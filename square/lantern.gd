extends Node2D

var height: float
var triple: bool
var light := 1.
var sector := 0
static var green := 0. # on the nights of the cult
static var gold := 0. # and yellow instead, on the King's
static var rose := 0. # hearts, on Valentine's night
# Half of a heart, from the notch on top to the tip.
const HEART = [Vector2(0,-.42),Vector2(.22,-.78),Vector2(.55,-.92),Vector2(.88,-.76),Vector2(1.02,-.40),Vector2(.92,-.02),Vector2(.60,.42),Vector2(0,1.05)]
const IRON = Color("#11111c")
const EDGE = Color("#575058")

func _draw():
    var s := height/200.
    draw_set_transform(Vector2.ZERO, 0., Vector2(s,s*.25))
    draw_circle(Vector2.ZERO,26,Color(0,0,0,.32))
    draw_set_transform(Vector2.ZERO, 0., Vector2(s,s))
    draw_rect(Rect2(-4,-190,8,180),IRON)
    draw_rect(Rect2(-2,-186,1.5,168),EDGE)
    draw_rect(Rect2(1,-186,1,168),Color("#332c34"))
    for ring in [[14,6,0],[11,5,6],[8,24,11],[9,5,35],[6,4,41],[6,4,144],[7,4,151],[6,6,164]]:
        var side: float = ring[0]
        var top: float = -ring[1]-ring[2]
        draw_rect(Rect2(-side,top,2*side,ring[1]), IRON)
        draw_line(Vector2(-side+1,top+1),Vector2(side-1,top+1),EDGE,1.5)
        draw_rect(Rect2(-side+2,top+2,2,ring[1]-2),Color("#37313c"))
    if triple:
        for sign_x in [-1,1]:
            var arm := PackedVector2Array()
            for j in 9:
                var t := j/8.*PI*.5
                arm.append(Vector2(sign_x*29.*sin(t),-151.-23.*(1.-cos(t))))
            draw_polyline(arm,IRON,4)
            draw_arc(Vector2(sign_x*12,-162),7.,0.,TAU,14,IRON,3)
            globe(Vector2(sign_x*29,-181),9)
    globe(Vector2(0,-200),12)

func globe(at: Vector2, r: float):
    draw_rect(Rect2(at+Vector2(-6,r-2), Vector2(12,8)),IRON)
    if rose > 0.: return heart(at+Vector2(0,-r*.35),r*1.4)
    draw_circle(at,r+2,IRON)
    draw_circle(at,r,Color("#4b5468").lerp(Color("#ffd08a").lerp(Color("#6dffa4").lerp(Color("#ffe23a"),gold),green),light))
    draw_circle(at+Vector2(0,-1),r*.8,Color(1.-.22*green*(1.-gold),.98,.91-(.05+.5*gold)*green,.08+light*.89))
    draw_circle(at+Vector2(-3,-4),r*.31,Color(1,1,1,.25+light*.65))
    for i in 8:
        draw_circle(at,r*(1.1+i*.5),Color(1.-.7*green*(1.-gold),.68+(.32-.16*gold)*green,.31+(.2-.45*gold)*green,.06*light*(1.-i/8.)))

func heart(at: Vector2, r: float):
    for ring in [[r+2.4,IRON],[r,Color("#55404e").lerp(Color("#ff4d6d"),light)],[r*.72,Color("#6b5260").lerp(Color("#ff8fa3"),light)],[r*.36,Color("#80666f").lerp(Color("#ffe3e6"),light)]]:
        var edge := PackedVector2Array()
        for p in HEART: edge.append(at+p*ring[0])
        for i in range(HEART.size()-2,0,-1): edge.append(at+HEART[i]*Vector2(-1,1)*ring[0])
        draw_colored_polygon(edge,ring[1])
    for i in 8:
        draw_circle(at,r*(1.+i*.45),Color(1.,.24,.34,.055*light*(1.-i/8.)))
