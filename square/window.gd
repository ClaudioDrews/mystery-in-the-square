extends Node2D

# A window of the Grande Hotel. Sometimes a pale woman stands there; a man comes, they quarrel,
# both vanish, and later only she is back. It only happens while the window is in the picture.
const PANE = Rect2(3397,655,46,106) # on the map, inside its frame
const CELL = 2. # the sheet is drawn at twice the size
# What each one does: seconds, her pose, his pose (-1: not there).
const STORY = [
    [5.,0,-1],[3.,1,-1],[4.,0,-1],[2.5,2,0],[1.6,3,0],[1.6,2,1],[1.4,4,2],[1.3,3,3],[1.2,4,1],[1.3,4,3],[1.5,3,2],[2.2,5,4],[1.8,5,5],
    [5.,-1,-1],[6.,0,-1],[4.,5,-1],[5.,0,-1],[3.,1,-1]]
const ALONE = [[5.,0,-1],[3.,1,-1],[4.,0,-1]]

var square: Node
var tex: Texture2D
var cell: Vector2
var story := []
var step := 0
var left := 0.
var wait := 6.
var her := 0. # how much of each can be seen
var him := 0.
var poses := [0,0]
var told := false
var nights := 0
var tonight := true # whether anybody stands there at all, from the game
var clock := 0.

func setup(owner_square: Node):
    square = owner_square
    texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
    var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://bank/janela.json"))
    cell = Vector2(meta.cell[0],meta.cell[1])
    tex = ImageTexture.create_from_image(Image.load_from_file(preload("res://bank.gd").image_path("res://bank/janela")))

func dusk():
    story = []
    wait = randf_range(3.,9.)
    her = 0.
    him = 0.
    told = false
    nights = 0

# She is there and the player stands close enough to be seen by her.
func watched() -> bool:
    return her > .9 and ((square.hero-Vector2(PANE.get_center().x,PANE.end.y+30.))*Vector2(1,1.5)).length() < 190.

func active() -> bool:
    return her+him > 0.

func advance(delta: float):
    clock += delta
    var near := Rect2(square.view_corner(),square.view).has_point(PANE.get_center())
    if story.is_empty():
        if near and tonight: wait -= delta
        if near and tonight and wait < 0.:
            # The whole quarrel comes first; later she may only be standing there.
            story = STORY if nights == 0 or randf() < .4 else ALONE
            nights += 1
            step = 0
            left = story[0][0]
    else:
        left -= delta
        if left < 0.:
            step += 1
            if step == story.size() or not near and story[step][1] < 0:
                story = []
                wait = randf_range(25.,70.)
            else: left = story[step][0]
    var now = story[step] if story else [0.,-1,-1]
    if now[1] >= 0: poses[0] = now[1]
    if now[2] >= 0: poses[1] = now[2]
    var before := her+him
    her = move_toward(her,float(now[1] >= 0),delta*.9)
    him = move_toward(him,float(now[2] >= 0),delta*1.1)
    if her > .8 and near and not told:
        told = true
        if square.link.on(): square.link.host.event("window")
    if her+him > 0. or before > 0.: queue_redraw()

func _draw():
    if her+him <= 0.: return
    var glow := maxf(her,him)
    # A cold light in the room, uneven as a lamp that fails.
    var flicker := .85+.15*sin(clock*9.)*sin(clock*3.1)
    draw_rect(PANE,Color(.10,.16,.26,.62*glow))
    draw_rect(PANE.grow(-5),Color(.35,.52,.72,.20*glow*flicker))
    var quarrel := him > .05
    shape(1,poses[1],him,13. if quarrel else 0.,flicker)
    shape(0,poses[0],her,-8.*him,flicker)
    # The bars of the window stay in front of them.
    var bar := Color(.05,.04,.06,.9*glow)
    draw_rect(Rect2(PANE.get_center().x-1.,PANE.position.y,2.,PANE.size.y),Color(bar,.45*glow))
    draw_rect(Rect2(PANE.position.x,PANE.position.y+24.,PANE.size.x,2.),bar)

func shape(row: int, pose: int, shown: float, dx: float, flicker: float):
    if shown <= 0.: return
    var size := cell/CELL
    var shake := Vector2(randf_range(-.6,.6),0) if him > .9 else Vector2(0,sin(clock*1.3)*.8)
    var to := Rect2(Vector2(PANE.get_center().x+dx-size.x*.5,PANE.end.y-size.y)+shake,size)
    # Nobody leaves the frame.
    var cut := to.intersection(PANE)
    var from := Rect2((cut.position-to.position)*CELL+Vector2(pose,row)*cell,cut.size*CELL)
    draw_texture_rect_region(tex,cut,from,Color(.78*flicker,.94*flicker,1.12*flicker,.88*shown))
