extends CanvasLayer

# The end of "The Last Screening" (src/stakeout.js in the game). The front of the Theatro faces away from
# the picture of the square, so the audience is seen from behind, in the street, with the film on the wall.
# "screening" in the state of the game says what is shown, "film" or "blank", and who came to see it.
const DIR = "res://screening/"
const FRONT = Vector2(1376,768) # the picture of the street
const FILM = Rect2(392,132,640,480) # where the light falls on it
const GROUND = 446. # where the band walks, in the film
# The people of the band: they are drawn together, and each one goes up and down at their own time.
const BAND = [0,97,198,278,390,474,556,652,736,822,985,1070,1153,1241]
const BAND_START = 2.3
const BAND_PACE = 205. # pixels of the film a second
const STRANGER = 8.6 # who walks behind the band, for four seconds
const STRANGER_TIME = 4.
const OUT = 15.4 # the film runs out of the reel
const DARK = 17. # and the lamp is turned off
# How each one stands: the pose seen from behind, the height, and the place, from the left edge to the right one.
const BACKS = {"Seu Bento":["1797924777298",185,74], "Fiscal":["1797924787285",185,74],
    "Dona Tereza":["1797924799887",218,65.6], "Guri":["1797924809735",164,82.2]}
const HEIGHTS = {"Lu":.90, "Dona Tereza":.86, "Cláudio":1.}
const PLACES = {"Fiscal":[.075,.93], "Seu Bento":[.20,1.], "Leitor":[.325,.95], "Guri":[.555,.94], "Dona Tereza":[.44,1.03],
    "Lu":[.755,1.02], "Cláudio":[.875,1.05]}

var square: Node
var told := {}
var clock := 0.
var front := Sprite2D.new()
var street := Node2D.new()
var crowd := Node2D.new()
var reel := SubViewport.new()
var film := Node2D.new()
var mat := ShaderMaterial.new()
var dim := ShaderMaterial.new()
var art := {}
var cells := {}

func setup(where: Node):
    square = where
    layer = 5 # over the names and signs
    visible = false
    street.draw.connect(paint_street)
    film.draw.connect(paint_film)
    crowd.draw.connect(paint_crowd)
    crowd.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    reel.size = Vector2i(640,480)
    reel.render_target_update_mode = SubViewport.UPDATE_DISABLED
    reel.add_child(film)
    add_child(reel)
    front.centered = false
    front.material = mat
    front.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
    for node in [street,front,crowd]: add_child(node)
    mat.shader = preload("res://screening.gdshader")
    dim.shader = preload("res://audience.gdshader")
    crowd.material = dim

func on() -> bool: return not told.is_empty()

func read(now, fresh := false):
    if not now is Dictionary:
        if on(): stop()
        return
    if on() and not fresh: return
    told = now
    clock = 0.
    if art.is_empty(): prepare()
    visible = true
    reel.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    show_it()

func stop():
    front.texture = null
    art.clear()
    told = {}
    visible = false
    reel.render_target_update_mode = SubViewport.UPDATE_DISABLED

# Read only on the nights that need it.
func prepare():
    for id in ["theatro.webp","square_1976.webp","parade.png","dancer.png","ghost.png"]:
        art[id.get_basename()] = ImageTexture.create_from_image(Image.load_from_file(DIR+id))
    cells = JSON.parse_string(FileAccess.get_file_as_string(DIR+"screening.json"))
    front.texture = art.theatro
    mat.set_shader_parameter("film",reel.get_texture())
    mat.set_shader_parameter("frame",Vector4(FILM.position.x/FRONT.x,FILM.position.y/FRONT.y,FILM.size.x/FRONT.x,FILM.size.y/FRONT.y))
    for id in BACKS:
        var from: Array = BACKS[id]
        square.cast.bodies[id+" back"] = [[square.cast.layer(from[0],Rect2(from[1]+from[2]*3-24,3,48,79))]]
    square.cast.cut()

func advance(delta: float):
    if not on(): return
    clock += delta
    show_it()

func blank() -> bool: return told.get("kind","") == "blank"

# The lamp stutters before it stays on.
func beam() -> float:
    var lit := 0. if clock < 1.1 else (.7 if fmod(clock,.17) < .09 else .1) if clock < 1.5 else 1.
    return lit if blank() or clock < DARK else maxf(0.,1.-(clock-DARK)*5.)

func shows() -> float:
    if blank(): return 0.
    return smoothstep(1.9,2.1,clock)*(1.-smoothstep(OUT,OUT+.12,clock))

func show_it():
    var view: Vector2 = square.view
    # The film always fits in the width; on a tall screen the street goes on below and the sky above.
    var k := minf(maxf(view.x/FRONT.x,view.y/FRONT.y),view.x*.97/FILM.size.x)
    front.scale = Vector2(k,k)
    front.position = Vector2(view.x*.5-(FILM.position.x+FILM.size.x*.5)*k,maxf(0.,(view.y-FRONT.y*k)*.42)).round()
    # A wide window may ask for more than the picture has at one side.
    if FRONT.x*k >= view.x: front.position.x = clampf(front.position.x,view.x-FRONT.x*k,0.)
    mat.set_shader_parameter("time",clock)
    mat.set_shader_parameter("beam",beam())
    mat.set_shader_parameter("shows",shows())
    mat.set_shader_parameter("dusk",.46*smoothstep(0.,1.,clock))
    for node in [street,film,crowd]: node.queue_redraw()

func paint_street():
    var view: Vector2 = square.view
    var dusk := .46*smoothstep(0.,1.,clock)
    street.draw_rect(Rect2(Vector2.ZERO,view),Color("#1b1d38")*Color(dusk,dusk,dusk))
    var k := front.scale.y
    var from := front.position.y+FRONT.y*k
    if from >= view.y: return
    # The last stones of the picture, once and again, into the dark.
    var strip := Rect2(0,722,FRONT.x,46)
    var row := 0
    while from < view.y:
        var low := dusk*maxf(.25,1.-row*.12)
        street.draw_texture_rect_region(art.theatro,Rect2(front.position.x,from-1,FRONT.x*k,strip.size.y*k+1),strip,Color(low,low,low))
        from += strip.size.y*k
        row += 1

func cell(of: String, column: int, foot: Vector2, by := .5):
    var c: Array = cells[of].cells[column]
    var size := Vector2(c[1],cells[of].h)
    film.draw_texture_rect_region(art[of],Rect2((foot-Vector2(size.x*by,size.y)).round(),size),Rect2(Vector2(c[0],0),size))

# Sixteen pictures a second, as the camera of the shop took them.
func paint_film():
    if art.is_empty(): return
    film.draw_rect(Rect2(0,0,640,480),Color.WHITE if blank() else Color.BLACK)
    if blank(): return
    var t := floorf(clock*16.)/16.
    film.draw_texture_rect(art.square_1976,Rect2(0,0,640,480),false,Color(1.25,1.2,1.15))
    var head := 640.-(t-BAND_START)*BAND_PACE
    var h: float = cells.parade.h
    for i in BAND.size()-1:
        var wide: float = BAND[i+1]-BAND[i]
        var at: float = head+BAND[i]
        if at > 640 or at+wide < 0: continue
        var step := roundf(3.*absf(sin(t*5.6+i*1.9)))
        film.draw_texture_rect_region(art.parade,Rect2(roundf(at),GROUND-h-step,wide,h),Rect2(BAND[i],0,wide,h))
    var walked := (t-STRANGER)/STRANGER_TIME
    if walked > 0. and walked < 1.:
        var pose: int = [0,1,4,5,0,2,3,3,2,1,4,5][int((t-STRANGER)*6.)%12]
        cell("ghost",pose,Vector2(lerpf(780,-20,walked),GROUND-12-roundf(2.*absf(sin(t*6.)))),1.)
    var turn := int(t*3.4)%6
    cell("dancer",turn,Vector2(548,472-roundf(5.*absf(sin(t*3.4*PI)))),[.48,.62,.52,.46,.42,.48][turn])

# Everybody who came, in front of the light: dark, with its colour on the shoulders.
func paint_crowd():
    var view: Vector2 = square.view
    var tall := view.y > view.x
    var full := view.y*(.19 if tall else .33)
    var lit := beam()*(.94+.06*sin(clock*41.))
    var dusk := smoothstep(0.,1.,clock)
    var night := (Color(.20,.21,.32)+Color(.26,.25,.22)*lit)*dusk
    dim.set_shader_parameter("night",Vector3(night.r,night.g,night.b))
    dim.set_shader_parameter("beam",lit)
    var wide := minf(view.x,view.y*1.75)
    for who in told.get("crowd",[]):
        var id: String = square.link.IDS.get(who,"Cláudio")
        if not PLACES.has(id): continue
        var place: Array = PLACES[id]
        var x: float = view.x*.5+(place[0]-.475)*wide*(1.06 if tall else .92)
        # On a narrow screen they stand in two rows.
        var deep := full*.42 if tall and id in ["Fiscal","Leitor","Guri","Lu"] else 0.
        var foot := Vector2(x,view.y*(.80 if tall else 1.02)+(place[1]-1.)*full-deep)
        var pose: String = id+" back" if BACKS.has(id) else {"Leitor":"Leitor3","Lu":"Lu3"}.get(id,"away")
        stand(pose,foot,full*HEIGHTS.get(id,.96),{"Leitor":2,"Lu":1,"Cláudio":2}.get(id,0),.007*sin(clock*2.2+float(id.hash()%17)))
        if id == "Cláudio": stand("depart",foot+Vector2(full*.42,full*.02),full*.35,int(clock*5.)%2,0.)
    crowd.draw_set_transform(Vector2.ZERO)

func stand(pose: String, foot: Vector2, height: float, frame: int, breath: float):
    var poses: Array = square.cast.bodies[pose]
    crowd.draw_set_transform(foot,0,Vector2(1,1.+breath)*height/100.)
    for part in poses[frame%poses.size()]:
        if part[0] == null: square.cast.fetch(part[3])
        crowd.draw_texture_rect_region(part[0],part[2],part[1])
