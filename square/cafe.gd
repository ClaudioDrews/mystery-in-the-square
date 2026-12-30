extends "res://painting.gd"

# The end of "The croaking" (Toads in src/campaigns.js) when Cláudio goes with the doctor, or she accepts his
# coffee: the two of them at a small table by the Mercado, green and shiny. "end" is "cafe" in the omen.
# Two pictures, one for tall screens and one for wide ones, each with a second one of the couple as they drink.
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

var beat := 0.
var hearts := []
var couple := Sprite2D.new()

func setup(where: Node):
    super(where)
    mat.shader = preload("res://cafe.gdshader")
    paint(couple)
    picture.add_child(couple)
    picture.move_child(couple,0)

func read(omen: Dictionary):
    var now: bool = omen.get("end","") == "cafe"
    if now == on(): return
    beat = 0.
    hearts = []
    if now: start()
    else:
        couple.texture = null
        stop()

func advance(delta: float):
    if not on(): return
    tick(delta,LONG)
    beat -= delta
    if clock > 1.4 and beat <= 0.:
        beat = randf_range(.28,.62)
        hearts.append({"x":randf_range(-1.,1.), "time":0., "long":randf_range(2.4,3.4), "sway":randf()*TAU, "size":[1.,1.5,1.5,2.].pick_random()})
    for h in hearts: h.time += delta
    hearts = hearts.filter(func(h): return h.time < h.long)
    show_it()

func sipping() -> bool: return clock > FIRST and fmod(clock-FIRST,EVERY) < SIP

func show_it():
    var which := "tall" if tall() else "wide"
    shot = SHOTS[which]
    couple.texture = piece("cafe/"+which+"_sip")
    couple.position = shot.couple.position
    couple.visible = sipping()
    cover(piece("cafe/"+which))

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
