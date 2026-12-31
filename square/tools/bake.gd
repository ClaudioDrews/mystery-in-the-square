extends SceneTree

# Run only in the disposable export tree. Never rewrite the original artwork.
const Bank = preload("res://bank.gd")
const Square = preload("res://square.gd")
var out: String

# What the plans of the square ask of it, without opening it.
class Ground:
    var mask := Image.load_from_file("res://world/mask.png")
    var extent := Vector2(mask.get_size()*4)
    func kind_at(at: Vector2) -> Color:
        if at.x < 0 or at.y < 0 or at.x >= extent.x or at.y >= extent.y: return Color.BLACK
        return mask.get_pixel(int(at.x/4),int(at.y/4))
    func open_at(at: Vector2) -> bool: return kind_at(at).r > .5

func _initialize():
    if not FileAccess.file_exists("res://.export-copy") or OS.get_cmdline_user_args().size() != 1:
        push_error("Use tools/web.sh to prepare a disposable export copy")
        return quit(1)
    out = OS.get_cmdline_user_args()[0]
    var ground := Ground.new()
    var painted := Square.painted_ground(true)
    if Vector2(painted.get_size()*2) != ground.extent: return quit(1)
    for y in ceili(ground.extent.y/Square.TILE): for x in ceili(ground.extent.x/Square.TILE):
        if Square.tile_of(painted,Vector2i(x,y)).save_webp(Square.tile_path(Vector2i(x,y))) != OK: return quit(1)
    for file in ["dusk","corner"]:
        if DirAccess.remove_absolute("res://world/"+file+".webp") != OK: return quit(1)
    var link = preload("res://link.gd")
    if link.survey(ground,Vector2i(ground.extent)/link.TILE).save_png(link.PLAN) != OK: return quit(1)
    var flies = preload("res://fireflies.gd").new()
    flies.settle(ground)
    FileAccess.open(flies.HOMES,FileAccess.WRITE).store_string(JSON.stringify(var_to_str(flies.swarm)))
    flies.free()
    var world = JSON.parse_string(FileAccess.get_file_as_string("res://world/world.json"))
    var sectors = preload("res://sectors.gd").new()
    sectors.setup(world,ground.extent)
    if sectors.weights.save_png("res://world/weights.png") != OK: return quit(1)
    if Square.fog_image().save_png("res://world/banks.png") != OK: return quit(1)
    for dir in ["bank","paintings/detail"]:
        for file in DirAccess.get_files_at("res://"+dir):
            if file.ends_with(".png") and not compress_sheet("res://"+dir+"/"+file): return quit(1)
    var cast = preload("res://cast.gd").new()
    cast.collect()
    # Include the backs of the spectators, normally registered only at the end of sessao.
    for back in preload("res://screening.gd").BACKS.values():
        cast.layer(back[0],Rect2(back[1]+back[2]*3-24,3,48,79))
    var crops := {}
    for id in cast.wanted:
        if cast.wanted[id][0][1] == 0.: continue # kept whole
        if not prepare_cast(cast,id,crops): return quit(1)
    FileAccess.open(cast.ROOT+"crops.json",FileAccess.WRITE).store_string(JSON.stringify(crops))
    for file in DirAccess.get_files_at(cast.ROOT):
        if file.ends_with(".jpg") and not cast.wanted.has(file.get_basename()):
            if DirAccess.remove_absolute(cast.ROOT+file) != OK: return quit(1)
    var walk := []
    for person in Bank.GUIDE.values(): walk.append(Bank.image_path(Bank.DIR+person.sheet))
    if not pack("walk",walk): return quit(1)
    if not pack("cult",["res://strange/arm.png","res://strange/dance.png","res://strange/deep.png","res://strange/fire.png","res://strange/god.png"]): return quit(1)
    if not pack("saucer",["res://strange/disc.png","res://strange/tarp.png","res://strange/pilot.png"]): return quit(1)
    for dir in ["screening","cafe","finale"]:
        var files := []
        for file in DirAccess.get_files_at("res://"+dir):
            files.append("res://"+dir+"/"+file)
        if not pack(dir,files): return quit(1)
    # A change to game code or dialogue must not invalidate the artwork.
    var art := []
    for dir in ["bank","world","world/sprites","strange","scenes","things","paintings/cast","paintings/detail"]:
        for file in DirAccess.get_files_at("res://"+dir):
            if file.get_extension() in ["png","jpg","webp"] or file == "crops.json":
                art.append("res://"+dir+"/"+file)
    if not pack("art",art): return quit(1)
    print("Square assets prepared")
    quit()

func compress_sheet(path: String) -> bool:
    var image := Image.load_from_file(path)
    var packed := image.save_webp_to_buffer(false)
    if packed.size() >= FileAccess.get_file_as_bytes(path).size(): return true
    var decoded := Image.new()
    if decoded.load_webp_from_buffer(packed) != OK or decoded.get_size() != image.get_size() or decoded.get_data() != image.get_data():
        return true
    var stream := FileAccess.open(path.get_basename()+".webp",FileAccess.WRITE)
    if not stream or not stream.store_buffer(packed): return false
    stream.close()
    return DirAccess.remove_absolute(path) == OK

func pack(name: String, paths: Array) -> bool:
    var writer := PCKPacker.new()
    if paths.is_empty() or writer.pck_start(out+"/"+name+".pck") != OK: return false
    paths.sort()
    for path in paths:
        if writer.add_file(path,path) != OK: return false
    if writer.flush() != OK: return false
    for path in paths:
        if DirAccess.remove_absolute(path) != OK: return false
    return true

# Keep only the pixels used in a pose, including its sampling border. Retain
# the original JPEG if the lossless result costs more than the whole sheet.
func prepare_cast(cast, id: String, crops: Dictionary) -> bool:
    var path: String = cast.ROOT+id+".jpg"
    var src := Image.load_from_file(path)
    var bounds := Rect2i(Vector2i.ZERO,src.get_size())
    var boxes := []
    var used := Rect2i()
    for want in cast.wanted[id]:
        var box: Rect2i = cast.bordered(cast.crop_rect(want,src.get_width())).intersection(bounds)
        used = used.merge(box) if used.has_area() else box
        boxes.append(box)
    var cut := Image.create_empty(used.size.x,used.size.y,false,src.get_format())
    cut.fill(Color.BLACK)
    for box in boxes: cut.blit_rect(src,box,box.position-used.position)
    var packed := cut.save_webp_to_buffer(false)
    if packed.size() >= FileAccess.get_file_as_bytes(path).size(): return true
    var decoded := Image.new()
    if decoded.load_webp_from_buffer(packed) != OK or decoded.get_data() != cut.get_data(): return false
    var stream := FileAccess.open(cast.ROOT+id+".webp",FileAccess.WRITE)
    if not stream or not stream.store_buffer(packed): return false
    stream.close()
    crops[id] = [src.get_width(),used.position.x,used.position.y]
    return DirAccess.remove_absolute(path) == OK
