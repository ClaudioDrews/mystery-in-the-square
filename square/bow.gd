extends RefCounted

# A drawn figure that hangs its head: the back curves forward and the head comes down towards the chest. The drawing is
# laid in thin bands, each moved a little, so that any sheet will do.
const BAND = 2. # pixels
const HIPS = .34 # of the height: from here up it bends
const FORWARD = .19 # of the height, at the top of the head
const DOWN = .15

# How far a point at this share of the height moves, in shares of the height.
static func bent(t: float, much: float) -> Vector2:
    var up := clampf((t-HIPS)/(1.-HIPS),0.,1.)
    return Vector2(FORWARD*up*up,DOWN*pow(up,1.4))*much

# "tall" is the height of the whole figure, whose feet are at 0; it faces the right.
static func draw(node: Node2D, tex: Texture2D, rect: Rect2, region: Rect2, tall: float, much: float, band := BAND):
    var many := maxi(1,ceili(rect.size.y/band))
    # From the feet up, so that the head lies over the chest.
    for i in range(many-1,-1,-1):
        var from := rect.position.y+rect.size.y*i/many
        var to := rect.position.y+rect.size.y*(i+1)/many
        var top := bent(-from/tall,much)*tall
        var low := bent(-to/tall,much)*tall
        node.draw_texture_rect_region(tex,Rect2(rect.position.x+(top.x+low.x)*.5,from+top.y,rect.size.x,to+low.y-from-top.y+.35),
            Rect2(region.position+Vector2(0,region.size.y*i/many),Vector2(region.size.x,region.size.y/many)))
