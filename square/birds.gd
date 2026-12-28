extends Node2D

# The shiny cowbirds that sleep by the hundred in the trees around the playground. At dusk they
# cross the square on their way there. They sit in the crowns, fly up now and then, burst out when
# somebody walks under them, and all at once when their lamps go out.
const COUNT = 170
const HOME = Vector2(1240,1960) # the middle of their trees
const REACH = 760.
const SPEED = 250.
const PERCH = 0
const FLY = 1
const LAND = 2
const WAIT = 3 # not in the square yet

var square: Node
var sheet: Texture2D
var flock := []
var roosts := [] # trees they sleep in
var calm := {} # tree -> seconds until it may be startled again
var restless := 20.
var crossing := -1. # seconds until they come in; below zero when they have
var clock := 0.
var airborne := 0

func setup(owner_square: Node):
    square = owner_square
    z_index = 6
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    sheet = ImageTexture.create_from_image(feathers())
    for i in square.trees.size():
        var t = square.trees[i]
        if t.center.distance_to(HOME) < REACH and t.half.y > 45. and t.half.x > 45.: roosts.append(i)
    for i in COUNT: flock.append({"at":Vector2.ZERO, "v":Vector2.ZERO, "is":PERCH, "tree":0, "perch":Vector2.ZERO,
        "left":0., "beat":randf()*4., "ring":randf_range(.35,1.), "turn":randf()*TAU, "brown":randf() < .4, "faces":randf() < .5})
    settle()

# Three wing beats from the side and a sitting bird: black with a violet sheen, and the brown
# females. Beak and tail tell them from bats.
const ART = [
    ["......##..........",".....####.........",".....+###.........","......+###........","......#####..##...","..#########+###=..",".####+######+##...","#.....######......","........##........"],
    ["..................","..................","..................","....+++++++..##...","..#########+###=..",".####+######+##...","#.....######......","..................",".................."],
    ["..................","..................","..................",".............##...","..#########+###=..",".####+######+##...","#.....+#####......",".....+###.........","....+##..........."],
    ["............##....","...........####=..","..........+###....",".......+#####.....",".....+######......","...########.......","..##...##.........",".##....#.#........",".................."],
]
const FRAME = Vector2i(18,9)

func feathers() -> Image:
    var img := Image.create_empty(FRAME.x*4,FRAME.y*2,false,Image.FORMAT_RGBA8)
    for sex in 2:
        var ink := {"#":Color("#0d0c16") if sex == 0 else Color("#43352a"), "+":Color("#4d5597") if sex == 0 else Color("#80694f"), "=":Color("#9a9aa2")}
        for f in 4: for y in FRAME.y: for x in FRAME.x:
            var c: String = ART[f][y][x]
            if ink.has(c): img.set_pixel(f*FRAME.x+x,sex*FRAME.y+y,ink[c])
    return img

func branch(b: Dictionary):
    b.tree = roosts[randi()%roosts.size()]
    var t = square.trees[b.tree]
    var p := Vector2(sqrt(randf())*.82,0).rotated(randf()*TAU)
    b.perch = t.center+p*t.half*Vector2(.82,.9)

func settle():
    for b in flock:
        branch(b)
        b.at = b.perch
        b.is = PERCH

# Another night: they are still on their way, and come over Cláudio wherever he is.
func dusk():
    calm.clear()
    restless = 25.
    crossing = randf_range(7.,12.)
    for b in flock:
        branch(b)
        b.is = WAIT

func come():
    crossing = -1.
    var corner: Vector2 = square.view_corner()
    var view: Vector2 = square.view
    var from := Vector2(corner.x+view.x+60.,clampf(square.hero.y-view.y*.22,corner.y+90.,corner.y+view.y*.6))
    # Already beside their trees: they come in from the other way.
    if square.hero.distance_to(HOME) < 900.: from = corner+Vector2(view.x+60.,60.)
    for i in flock.size():
        var b = flock[i]
        b.is = LAND
        b.at = from+Vector2(pow(randf(),1.4)*1500.,randfn(0.,75.))
        b.v = Vector2(-SPEED,0)
        b.left = 0.
    tell("cross")

# Those of one tree, or a share of all, take off, wheel about and go back.
func stir(share: float, tree := -1, long := Vector2(4,9)) -> int:
    var up := 0
    for b in flock:
        if b.is != PERCH or tree >= 0 and b.tree != tree or randf() > share: continue
        b.is = FLY
        b.left = randf_range(long.x,long.y)
        b.v = Vector2(randf_range(-1.,1.),randf_range(-1.,-.2))*SPEED*.7
        up += 1
    return up

func dark():
    if crossing >= 0.: come()
    stir(1.,-1,Vector2(8,15))
    restless = 14.

func tell(what: String):
    if square.link.on(): square.link.host.event(what)

func advance(delta: float):
    clock += delta
    if crossing >= 0.:
        crossing -= delta
        if crossing < 0.: come()
    var close: bool = square.in_view(HOME) or square.hero.distance_to(HOME) < 1300.
    restless -= delta
    if restless < 0.:
        restless = randf_range(14.,30.)
        if close and stir(randf_range(.15,.4)) > 3: tell("stir")
    for i in roosts:
        calm[i] = calm.get(i,0.)-delta
        var t = square.trees[i]
        if calm[i] < 0. and ((square.hero-Vector2(0,40)-t.center)/(t.half+Vector2(60,110))).length() < 1.:
            calm[i] = 22.
            if stir(1.,i,Vector2(5,10)) > 3: tell("burst")
    airborne = 0
    var frame := Rect2(square.view_corner(),square.view).grow(80)
    for b in flock:
        if b.is == PERCH or b.is == WAIT: continue
        b.beat += delta*(13. if b.v.y < 40. else 7.)
        var goal: Vector2 = b.perch
        if b.is == FLY:
            b.left -= delta
            b.turn += delta*(1.1+.5*b.ring)
            goal = HOME+Vector2(sin(clock*.31)*180.,-150.+cos(clock*.4)*60.)+Vector2(cos(b.turn),sin(b.turn)*.5)*430.*b.ring
            if b.left < 0.:
                branch(b)
                b.is = LAND
        var to: Vector2 = goal-b.at
        var far := to.length()
        var fast: float = SPEED*(.85+.4*b.ring)*(1. if b.is == FLY else clampf(far/110.,.25,1.25))
        b.v = b.v.lerp(to/maxf(far,1.)*fast,minf(1.,delta*(2.2 if far > 130. else 7.)))
        b.at += b.v*delta+Vector2(sin(clock*5.+b.turn),cos(clock*4.+b.beat*.1))*delta*22.
        if b.is == LAND and far < 9.:
            b.is = PERCH
            b.at = b.perch
        elif frame.has_point(b.at): airborne += 1
    if airborne or close: queue_redraw()

func _draw():
    var frame := Rect2(square.view_corner(),square.view).grow(20)
    for b in flock:
        if b.is == WAIT or not frame.has_point(b.at): continue
        var pose := 3
        var shade := 1.
        if b.is == PERCH:
            # Under an opened crown they would hang in the air.
            shade = clampf(square.trees[b.tree].fade*1.6-.6,0.,1.)
            if shade <= 0.: continue
        else: pose = [0,1,2,1][int(b.beat)%4]
        var gloom: float = 1.-.45*square.sectors.darkness(b.at)
        var size: Vector2 = Vector2(FRAME)*(1.45+.25*b.ring if b.is != PERCH else 1.2)
        var flip: bool = b.v.x < 0. if b.is != PERCH else b.faces
        var tilt: float = clampf(b.v.y/SPEED,-.7,.7)*.6*(-1. if flip else 1.) if b.is != PERCH else 0.
        draw_set_transform(b.at.round(),tilt,Vector2(-1 if flip else 1,1))
        draw_texture_rect_region(sheet,Rect2(-size*.5,size),Rect2(pose*FRAME.x,FRAME.y if b.brown else 0,FRAME.x,FRAME.y),Color(gloom,gloom,gloom,shade))
    draw_set_transform(Vector2.ZERO)
