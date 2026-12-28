extends SceneTree
# Heads of the painted figures, for the panel of the game:
# godot --headless --path . --script tools/portraits.gd -- OUT_DIR
const Cast = preload("res://cast.gd")
const NAMES = {"Cláudio":"me","Lu":"lu","Seu Bento":"bento","Fiscal":"fiscal","Dona Tereza":"tereza","Guri":"guri","Leitor":"leitor"}
const SIDE = 192

func _init():
    var cast = Cast.new()
    cast.load_cast()
    var out: String = OS.get_cmdline_user_args()[0]
    for who in NAMES:
        # The top of a 100-unit body.
        var tall := 38.
        var k := SIDE/tall
        var face := Image.create_empty(SIDE,SIDE,false,Image.FORMAT_RGBA8)
        for part in cast.bodies[who][0]:
            var piece: Image = part[0].get_image()
            piece.convert(Image.FORMAT_RGBA8)
            piece = piece.get_region(Rect2i(part[1]))
            for y in piece.get_height(): for x in piece.get_width():
                # The same key as figure.gdshader.
                var c := piece.get_pixel(x,y)
                var chroma := minf(c.r-c.g,c.b-c.g)
                c.a *= 1.-smoothstep(.07,.265,chroma)
                c.r -= maxf(chroma-.02,0.)*.78
                c.b -= maxf(chroma-.02,0.)*.78
                piece.set_pixel(x,y,c)
            var to: Rect2 = part[2]
            piece.resize(int(to.size.x*k),int(to.size.y*k),Image.INTERPOLATE_LANCZOS)
            face.blend_rect(piece,Rect2i(Vector2i.ZERO,piece.get_size()),Vector2i(Vector2(SIDE*.5+to.position.x*k,(to.position.y+102.)*k)))
        face.save_webp(out.path_join(NAMES[who]+".webp"),true,.88)
    quit()
