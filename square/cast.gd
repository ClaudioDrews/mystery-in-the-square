extends RefCounted

const Bow = preload("res://bow.gd")
const Bank = preload("res://bank.gd")

# Crop in coordinates of a 740 px wide contact sheet unless a width is given.
# Each layer is [sheet, crop, horizontal center, bottom, height] in a 100-unit body.
# A part of a pose is [picture, crop in it, where it goes, sheet]; the picture is null until the sheet is read (fetch).
const ROOT = "res://paintings/cast/"
const REGULARS = {
    "Seu Bento": ["1797924777298", 185, 74],
    "Fiscal": ["1797924787285", 185, 74],
    "Dona Tereza": ["1797924799887", 218, 65.6],
    "Guri": ["1797924809735", 164, 82.2],
}
const PARTS = {
    "trousers": ["1797924765532", Rect2(85,27,50,71), 0,0,38],
    "skirt": ["1797924759982", Rect2(97,20,54,81), 0,0,40],
    "jacket": ["1797924745936", Rect2(12,8,68,61), 0,-32,39],
    "cardigan": ["1797924738069", Rect2(10,5,71,69), 0,-32,39],
    "reader": ["1797924698353", Rect2(4,3,43,49), 0,-65,35],
    "young": ["1797924370302", Rect2(2,4,42,49), 0,-65,35],
}
# Recombine these parts or add a new outfit without editing a source JPEG.
const OUTFITS = {"Leitor": ["trousers", "cardigan", "reader"]}
const WALK = [Rect2(42,21,148,285), Rect2(282,22,136,280),
              Rect2(514,21,140,277), Rect2(501,320,162,281)]
const RUN = [Rect2(115,260,91,62), Rect2(347,260,92,62),
             Rect2(569,260,93,62), Rect2(819,259,90,63)]
const ART = "res://paintings/detail/"
var wanted := {} # sheet -> [part, width of its coordinates], until it is read; no width for one that is kept whole
var bodies := {}
var sizes = null # of the sheets that the export has cut down

# The sheet and the crop in its pixels are filled in by fetch(), once all crops are known.
func layer(id: String, rect: Rect2, width := 740., x := 0., bottom := 0., height := 100.):
    var size := rect.size * height / rect.size.y
    var part := [null,rect,Rect2(Vector2(x - size.x*.5, bottom - size.y),size),id]
    enlist(id,part,width)
    return part

func enlist(id: String, part: Array, width := 0.):
    if not wanted.has(id): wanted[id] = []
    wanted[id].append([part,width])

# The sheets are far larger than the poses in use: open one at a time and keep only those.
static func crop_rect(want: Array, width: int) -> Rect2:
    var scale: float = width/want[1]
    var rect: Rect2 = want[0][1]
    return Rect2(rect.position*scale,rect.size*scale)

static func bordered(rect: Rect2) -> Rect2i:
    return Rect2i(Vector2i(rect.position.floor()),Vector2i.ZERO).expand(Vector2i(rect.end.ceil())).grow(1)

func cut():
    for id in wanted.keys(): fetch(id)

static func there(path: String) -> bool: return FileAccess.file_exists(Bank.image_path(path))

# Read one sheet and hand its pictures to the poses that wait for it. A person seen before that brings their own forward (paint).
func fetch(id: String):
    if not wanted.has(id): return
    var wants: Array = wanted[id]
    wanted.erase(id)
    if wants[0][1] == 0.:
        var whole := ImageTexture.create_from_image(Image.load_from_file(Bank.image_path(id)))
        for want in wants: want[0][0] = whole
        return
    var prepared := ROOT+"crops.json"
    if sizes == null: sizes = JSON.parse_string(FileAccess.get_file_as_string(prepared)) if FileAccess.file_exists(prepared) else {}
    var path: String = ROOT + id + (".webp" if sizes.has(id) else ".jpg")
    var src := Image.load_from_file(path) if FileAccess.file_exists(path) else null
    if not src:
        push_error("Missing sprite sheet " + path)
        return
    var size: Array = sizes.get(id,[src.get_width(),0,0])
    var offset := Vector2i(size[1],size[2])
    var whole := Rect2i(offset,src.get_size())
    var crops := {}
    for want in wants:
        var part: Array = want[0]
        var rect := crop_rect(want,int(size[0]))
        var room := bordered(rect).intersection(whole)
        if not crops.has(room):
            crops[room] = ImageTexture.create_from_image(src.get_region(Rect2i(room.position-offset,room.size)))
        part[0] = crops[room]
        part[1] = Rect2(rect.position-Vector2(room.position),rect.size)

# Pivots sit below the hips, not halfway between the extremes of a stride.
# Register each row once so feet and shadows stay on the same baseline.
func cycle(name: String, sheet: String, centers: Array, width: int, top: int, bottom: int, scale: float):
    var key := ART+sheet
    if not bodies.has(name): bodies[name] = []
    for x in centers:
        var rect := Rect2(x-width*.5,top,width,bottom-top)
        var dest := Rect2(-width*.5*scale,(top-bottom)*scale,width*scale,(bottom-top)*scale)
        var part := [null,rect,dest,key]
        enlist(key,part)
        bodies[name].append([part])

func movement():
    if there(ART+"walk"):
        cycle("profile","walk",[107,301,494,686,879,1071,1262,1450],172,24,314,.342)
        cycle("toward","walk",[100,294,485,677,871,1060,1252,1445],152,364,658,.342)
        cycle("away","walk",[100,294,485,677,871,1060,1252,1445],152,704,998,.342)
    if there(ART+"run"):
        cycle("sprint","run",[224,666,1110,1552],380,32,412,.25)
        cycle("sprint","run",[224,666,1110,1552],380,478,857,.25)
    if there(ART+"dash"):
        cycle("dash_down","dash",[228,668,1109,1547],260,22,422,.242)
        cycle("dash_up","dash",[228,668,1109,1547],260,464,872,.242)
    if there(ART+"terrier"):
        cycle("wag","terrier",[178,478,778,1073],264,62,284,.45)
        # Capture all four intact silhouettes from the second row. Their feet
        # share a baseline and the ear stays at the same offset from the root.
        cycle("trot","terrier",[164,468,772,1075],254,354,551,.52)
        cycle("bound","terrier",[174,482,774,1074],274,628,832,.46)
        cycle("approach","terrier",[175,472],240,922,1183,.39)
        cycle("depart","terrier",[770,1068],240,922,1183,.39)

func load_cast(now := true):
    movement()
    collect()
    if now: cut()

func collect():
    resident_walks()
    bodies["Cláudio"] = [[layer("1794424447931",Rect2(63,19,226,624),500)]]
    bodies["Christopher"] = [[layer("1794424569036",Rect2(144,71,219,230),500)]]
    for rect in WALK: bodies["Cláudio"].append([layer("1794424859247",rect,700)])
    for rect in RUN: bodies["Christopher"].append([layer("1000410055",rect,1152)])
    bodies["Lu"] = [[layer("1794424496972",Rect2(113,160,109,302),295)]]
    # In these cells the gesture extends to the right of the body.
    for x in [104,174,240,308,375,444,513,586]:
        bodies["Lu"].append([layer("1000410056",Rect2(x-22,21,57,83),740,6.5)])
    for id in REGULARS:
        var sheet = REGULARS[id]
        bodies[id] = [[layer(sheet[0],Rect2(sheet[1]-24,3,48,79))]]
        for i in 6:
            var center: float = sheet[1]+i*sheet[2]
            bodies[id].append([layer(sheet[0],Rect2(center-31,336,62,78))])
    for id in OUTFITS:
        var layers := []
        for key in OUTFITS[id]:
            var p = PARTS[key]
            layers.append(layer(p[0],p[1],740,p[2],p[3],p[4]))
        bodies[id] = [layers]
    for rect in [Rect2(94,143,82,66),Rect2(185,144,90,65),Rect2(281,144,83,65)]:
        bodies["Leitor"].append([bodies["Leitor"][0][0],
            layer("1797924738069",rect,740,0,-32,39),
            layer("1797924698353",Rect2(4,55,43,49),740,0,-65,35)])

func gesture(id: String, time: float) -> int:
    var sequence := [0,2,2,3,2,0,0,4,5,5,6,0,0,0]
    if id == "Lu": sequence = [1,2,2,3,3,4,5,6,7,8,8,1,1,1]
    if id == "Leitor": sequence = [0,1,2,2,1,0,0,3,3,1,0,0]
    return sequence[int(time*4.2)%sequence.size()]

func paint(node: Node2D, id: String, height: float, flip: bool, frame: int, lift: float, breath: float):
    node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    for r in [.23,.18,.12]:
        node.draw_circle(Vector2.ZERO, height*r, Color(0,0,0,.28))
    node.draw_set_transform(Vector2(0,-lift),0,Vector2(-1 if flip else 1,1+breath)*height/100.)
    var poses = bodies[id]
    var bow: float = node.get_meta("bow",0.)
    for part in poses[frame % poses.size()]:
        if part[0] == null: fetch(part[3])
        if bow > 0.: Bow.draw(node,part[0],part[2],part[1],100.,bow,200./height)
        else: node.draw_texture_rect_region(part[0],part[2],part[1])
    node.draw_set_transform(Vector2.ZERO)


# Drawn frames from a sheet of tools/cut.py: each row becomes the pose ID+suffix.
func atlas(id: String, path: String, rows: Dictionary):
    var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(path+".json"))
    var cell := Vector2(meta.cell[0],meta.cell[1])
    var k: float = 100./(cell.y-8.*meta.scale) # the cutter leaves 8 pixels over the head
    var row := 0
    for name in meta.rows:
        var key: String = id+rows[name]
        bodies[key] = []
        for i in int(meta.rows[name]):
            var part := [null,Rect2(Vector2(i,row)*cell,cell),Rect2(Vector2(-cell.x*.5,-cell.y)*k,cell*k),path]
            enlist(path,part)
            bodies[key].append([part])
        row += 1

# Use the actual walk and passing poses on each contact sheet.
# Each source frame has one scale for the entire body.
func resident_walks():
    for id in REGULARS:
        var data = REGULARS[id]
        var first: float = data[1]
        var pitch: float = data[2]
        for row in [1,2,3]:
            var key: String = id+str(row)
            bodies[key] = []
            for i in 6:
                var center := first+pitch*i
                var top: float = 4.+83.*row
                bodies[key].append([layer(data[0],Rect2(center-28,top,56,79))])
    atlas("Lu","res://bank/lu",{"side":"2","front":"1","back":"3","run_side":"run2","run_front":"run1","run_back":"run3"})
    # Leitor already uses a modular outfit. Keep its matching original
    # walking trousers and front/back layers, with the same proportions at rest.
    for row in [1,3]:
        var key := "Leitor"+str(row)
        bodies[key] = []
        var head := Rect2(4,3,43,49) if row == 1 else Rect2(477,3,48,49)
        var coat := Rect2(10,5,71,69) if row == 1 else Rect2(564,5,77,69)
        for i in [1,2,0,3,4,0]:
            bodies[key].append([
                layer("1797924765532",Rect2(85+i*74,27 if row==1 else 235,50,71),740,0,0,38),
                layer("1797924738069",coat,740,0,-32,39),
                layer("1797924698353",head,740,0,-65,35)])
    bodies["Leitor2"] = []
    for x in [257,553,480,108,184,184]:
        bodies["Leitor2"].append([
            layer("1797924765532",Rect2(x-35,132,70,71),740,0,0,38),
            layer("1797924738069",Rect2(472,5,77,69),740,0,-32,39),
            layer("1797924698353",Rect2(164,3,43,49),740,0,-65,35)])

func stride_row(id: String, heading: int) -> int:
    var row := 2 if heading == 0 else 1 if heading > 0 else 3
    return row if bodies.has(id+str(row)) else 2

func stroll(node: Node2D, id: String, height: float, w: Dictionary):
    var row := stride_row(id,w.heading)
    var flip: bool = row == 2 and w.left
    var key := id+str(row)
    var index := int(w.phase*6.)
    if id == "Lu":
        # Eight drawn steps each way, and a run for when the lights go out.
        if w.get("run",false): key = "Lurun"+str(row)
        paint(node,key,height,flip,int(w.phase*bodies[key].size()),0.,0.)
        return
    elif id == "Guri":
        index = [0,2,3,4][int(w.phase*4.)]
    var lift := (1.-cos(w.phase*TAU*2.))*.65
    paint(node,key,height,flip,index,lift,0.)
