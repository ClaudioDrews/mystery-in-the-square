extends CanvasLayer

# The end of "The croaking" (Toads in src/campaigns.js) when Cláudio goes with the doctor, or she accepts his
# coffee: the two of them at a small table by the Mercado, green and shiny. "end" is "cafe" in the omen.
# Two pictures, one for tall screens and one for wide ones, each with a second one of the couple as they drink.
const DIR = "res://cafe/"
const SHOTS = {
    "tall": {"size":Vector2(756,1344), "couple":Rect2(160,770,460,290), "focus":Vector2(378,1010), "cups":[Vector2(356,966),Vector2(425,966)], "dot":3.},
    "wide": {"size":Vector2(1344,756), "couple":Rect2(510,435,280,205), "focus":Vector2(656,560), "cups":[Vector2(643,545),Vector2(681,545)], "dot":2.},
}
const HEART = ["0110110","1211113","1111133","0111133","0011330","0003300"]
const RED = Color("#e8304a")
const SHINE = Color("#d9ff9a")
const MOSS = Color("#5fae2e")
const FIRST = 3.4 # the first sip, how often there is one, and how long it takes
const EVERY = 5.2
const SIP = 1.7
const LONG = 14. # then the last page comes over it

var square: Node
var clock := -1. # below zero, there is no scene
var beat := 0.
var art := {}
var shot := {}
var hearts := []
var ground := ColorRect.new()
var picture := Sprite2D.new()
var couple := Sprite2D.new()
var air := Node2D.new() # steam and hearts
var mat := ShaderMaterial.new()

func setup(where: Node):
    square = where
    layer = 5 # over the names and signs, as the film of the Theatro
    visible = false
    mat.shader = preload("res://cafe.gdshader")
    ground.color = Color("#0c1f1f")
    air.draw.connect(paint_air)
    for sprite in [picture,couple]:
        sprite.centered = false
        sprite.material = mat
        sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
    picture.add_child(couple)
    picture.add_child(air)
    for node in [ground,picture]: add_child(node)

func on() -> bool: return clock >= 0.

func read(omen: Dictionary):
    var now: bool = omen.get("end","") == "cafe"
    if now == on(): return
    clock = 0. if now else -1.
    beat = 0.
    hearts = []
    visible = now
    if now:
        # Read only on the nights that need it.
        if art.is_empty():
            for id in ["tall","tall_sip","wide","wide_sip"]: art[id] = ImageTexture.create_from_image(Image.load_from_file(DIR+id+".webp"))
        show_it()

func advance(delta: float):
    if not on(): return
    clock += delta
    if clock >= LONG and clock-delta < LONG and square.link.on(): square.link.host.event("away")
    beat -= delta
    if clock > 1.4 and beat <= 0.:
        beat = randf_range(.28,.62)
        hearts.append({"x":randf_range(-1.,1.), "time":0., "long":randf_range(2.4,3.4), "sway":randf()*TAU, "size":[1.,1.5,1.5,2.].pick_random()})
    for h in hearts: h.time += delta
    hearts = hearts.filter(func(h): return h.time < h.long)
    show_it()

func sipping() -> bool: return clock > FIRST and fmod(clock-FIRST,EVERY) < SIP

# The picture covers the view, with the couple as near its middle as the edges allow.
func show_it():
    var view: Vector2 = square.view
    var which := "tall" if view.x < view.y else "wide"
    shot = SHOTS[which]
    var k := maxf(view.x/shot.size.x,view.y/shot.size.y)
    picture.texture = art[which]
    picture.scale = Vector2(k,k)
    picture.position = (view*Vector2(.5,.62)-shot.focus*k).clamp(view-shot.size*k,Vector2.ZERO).round()
    couple.texture = art[which+"_sip"]
    couple.position = shot.couple.position
    couple.visible = sipping()
    ground.size = view
    var come := smoothstep(0.,1.3,clock)
    ground.color.a = come
    picture.modulate.a = come
    mat.set_shader_parameter("time",clock)
    air.queue_redraw()

func paint_air():
    var dot: float = shot.dot
    # Steam, while the cups are on the table.
    if not sipping():
        for cup in shot.cups:
            for i in 9:
                var up := fmod(clock*.45+i/9.,1.)
                var at: Vector2 = cup+Vector2(sin(up*7.+clock*1.4+cup.x)*3.5*up,-4.-up*20.)*dot
                air.draw_rect(Rect2((at/dot).round()*dot,Vector2.ONE*dot),Color(.90,1.,.88,.42*sin(PI*up)))
    for h in hearts:
        var far: float = h.time/h.long
        var box: Rect2 = shot.couple
        var at := Vector2(box.get_center().x+h.x*box.size.x*.30+sin(h.time*2.2+h.sway)*7.*dot,box.position.y+box.size.y*(-.02-far*.85))
        var fade: float = smoothstep(0.,.12,far)*(1.-smoothstep(.72,1.,far))
        var pixel: float = h.size*dot
        for y in 6: for x in 7:
            var tone: String = HEART[y][x]
            if tone != "0": air.draw_rect(Rect2(at+Vector2(x-3.5,y)*pixel,Vector2.ONE*pixel),Color(RED if tone == "1" else SHINE if tone == "2" else MOSS,fade))
