extends CanvasLayer

# What the last scenes painted over the square have in common (cafe.gd, finale.gd): a picture for tall screens
# and one for wide ones, which covers the view, comes in slowly and stays behind the last page.
var square: Node
var playing := false
var clock := 0. # below zero, something else is still to be seen in the square
var art := {}
var shot := {} # the size of the picture at hand, what of it goes near the middle, and whatever its scene needs
var ground := ColorRect.new()
var picture := Sprite2D.new()
var air := Node2D.new() # what moves over the picture
var mat := ShaderMaterial.new()

func setup(where: Node):
    square = where
    layer = 5 # over the names and signs, as the film of the Theatro
    visible = false
    ground.color = Color("#0c1f1f")
    air.draw.connect(paint_air)
    paint(picture)
    picture.add_child(air)
    for node in [ground,picture]: add_child(node)

func paint(sprite: Sprite2D):
    sprite.centered = false
    sprite.material = mat
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR

func on() -> bool: return playing

func start(from := 0.):
    playing = true
    clock = from
    show_it()

func stop():
    playing = false
    visible = false
    picture.texture = null
    art.clear()

# A picture is read only on the night that needs it.
func piece(path: String) -> Texture2D:
    if not art.has(path): art[path] = ImageTexture.create_from_image(Image.load_from_file("res://"+path+".webp"))
    return art[path]

# The last page comes when the scene has lasted this long.
func tick(delta: float, long: float):
    clock += delta
    if clock >= long and clock-delta < long and square.link.on(): square.link.host.event("away")

func tall() -> bool: return square.view.x < square.view.y

# With the focus of the shot as near the middle of the view as the edges allow.
func cover(texture: Texture2D):
    var view: Vector2 = square.view
    var k := maxf(view.x/shot.size.x,view.y/shot.size.y)
    picture.texture = texture
    picture.scale = Vector2(k,k)
    picture.position = (view*Vector2(.5,.62)-shot.focus*k).clamp(view-shot.size*k,Vector2.ZERO).round()
    ground.size = view
    var come := smoothstep(0.,1.3,clock)
    visible = playing and clock >= 0.
    ground.color.a = come
    picture.modulate.a = come
    mat.set_shader_parameter("time",clock)
    air.queue_redraw()

func show_it(): pass
func paint_air(): pass
