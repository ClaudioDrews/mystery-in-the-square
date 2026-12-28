extends RefCounted

# Positions are in ground pixels. The third axis is height above the pavement.
# Both stilts keep their length in this space, including on the two depth views.
const DEPTH := 140./215.
const GROUND := Vector2(1.,1./DEPTH)
const THIGH := 25.
const POLE := 89.
const LANE := 16.
const LIFT := 8.
const START := .535
const END := .965

# Measure from the walker's current station on the loop. A foot may still be
# on the previous segment or already reaching around the next corner.
static func station(w: Dictionary, offset: float) -> Vector2:
    var here: Vector2 = w.at*GROUND
    var index: int = w.next
    var way := 1
    if offset < 0.:
        index -= 1
        way = -1
    var remaining := absf(offset)
    for i in w.route.size():
        var target: Vector2 = w.route[posmod(index,w.route.size())]*GROUND
        var span := here.distance_to(target)
        if span >= remaining: return here.move_toward(target,remaining)
        remaining -= span
        here = target
        index += way
    return here

static func contact(w: Dictionary, offset: float, side: float) -> Vector2:
    var tangent := (station(w,offset+24.)-station(w,offset-24.)).normalized()
    return station(w,offset)+Vector2(-tangent.y,tangent.x)*side*LANE

static func tip(w: Dictionary, side: float) -> Vector3:
    var p := fposmod(w.phase+(.5 if side < 0. else 0.),1.)
    var offset: float = (.25-p)*w.stride
    var progress := clampf((p-START)/(END-START),0.,1.)
    var point := contact(w,offset,side)
    if progress > 0.:
        point = point.lerp(contact(w,offset+w.stride,side),smoothstep(0.,1.,progress))
    return Vector3(point.x,point.y,LIFT*sin(PI*progress)**2*w.get("load",1.))

static func project(v: Vector3) -> Vector2:
    return Vector2(v.x,v.y*DEPTH-v.z)

# Two rigid links. The knee bends forward, lifting the entire boot with its pole.
static func knee(hip: Vector3, foot: Vector3, forward: Vector3) -> Vector3:
    var line := foot-hip
    var axis := line.normalized()
    var along := (THIGH*THIGH-POLE*POLE+line.length_squared())/(2.*line.length())
    var bend := sqrt(maxf(0.,THIGH*THIGH-along*along))
    return hip+axis*along+forward.slide(axis).normalized()*bend

static func pose(w: Dictionary) -> Dictionary:
    var pos: Vector2 = w.at*GROUND
    var center := Vector3(pos.x,pos.y,0.)
    var tangent := (station(w,26.)-station(w,-26.)).normalized()
    var forward := Vector3(tangent.x,tangent.y,0.)
    var lateral := Vector3(-tangent.y,tangent.x,0.)
    var balance: float = sin(TAU*w.phase)*w.get("load",1.)
    var pelvis := lateral*balance*6.5
    var height := THIGH+POLE
    var legs := []
    for side in [-1.,1.]:
        var foot := tip(w,side)-center
        var hip: Vector3 = pelvis+lateral*side*8.
        # Both soles must be reachable during the brief transfer of weight.
        var reach := sqrt(maxf(0.,(THIGH+POLE)**2-Vector2(foot.x-hip.x,foot.y-hip.y).length_squared()))
        height = minf(height,foot.z+reach)
        legs.append({"side":side,"foot":foot,"hip":hip})
    height -= .55
    pelvis.z = height
    for leg in legs:
        leg.hip.z = height
        leg.knee = knee(leg.hip,leg.foot,forward)
    return {"legs":legs,"pelvis":pelvis,"tangent":tangent,"balance":balance}

# Keep the CanvasItem origin at pavement level. The occlusion and night
# shaders read its world Y, even for the performer's head and hands.
static func patch(body: Node2D, tex: Texture2D, origin: Vector2, area: Rect2,
        transform: Transform2D, tint := Color.WHITE):
    var points := PackedVector2Array([area.position,Vector2(area.end.x,area.position.y),
        area.end,Vector2(area.position.x,area.end.y)])
    var uv := PackedVector2Array()
    for v in points: uv.append((origin+v)/tex.get_size())
    body.draw_polygon(transform*points,PackedColorArray([tint]),uv,tex)

# Register a strip of the original artwork between two joints. Only its
# projected length changes with perspective. The transverse width stays fixed.
static func strip(body: Node2D, tex: Texture2D, origin: Vector2, area: Rect2,
        a: Vector2, b: Vector2, start: Vector2, end: Vector2, tint: Color, mirror := 1.):
    var from := Transform2D((b-a).angle(),a)
    var to := Transform2D((end-start).angle(),Vector2(start.distance_to(end)/a.distance_to(b),mirror),0.,start)
    patch(body,tex,origin,area,to*from.affine_inverse(),tint)

static func draw_leg(body: Node2D, tex: Texture2D, leg: Dictionary, row: int, face: float, offset: Vector2):
    var hip := project(leg.hip)+offset
    var pivot := project(leg.knee)+offset
    var foot := project(leg.foot)+offset
    var near: bool = leg.side*face > 0.
    var tint := Color(.72,.70,.71) if row == 0 and not near else Color.WHITE
    if row == 0:
        # The forward boot is unobscured, right down to its dark rubber cap.
        var origin := Vector2(139,0)
        strip(body,tex,origin,Rect2(1,102,31,90),Vector2(7,102),Vector2(25,192),
            pivot,foot,tint,face)
    else:
        var origin := Vector2(417,row*192)
        var right: bool = leg.side*(1. if row == 2 else -1.) > 0.
        var side := 1. if right else -1.
        var top := 96. if row == 1 else 92.
        strip(body,tex,origin,Rect2(0 if right else -27,top,27,192-top),
            Vector2(side*10.,top+2.),Vector2(side*18.,192),pivot,foot,tint)
    var breeches := Vector2(417,192)
    strip(body,tex,breeches,Rect2(0,72,21,29),Vector2(9,75),Vector2(10,98),hip,pivot,tint)

static func paint(body: Node2D, w: Dictionary):
    var p := pose(w)
    var dir: Vector2 = p.tangent
    var row := 0 if absf(dir.y) < absf(dir.x)*1.35 else 1 if dir.y > 0. else 2
    var face := -1. if row == 0 and dir.x < 0. else 1.
    var offset: Vector2 = w.at-w.at.round()
    var pelvis := project(p.pelvis)+offset
    body.draw_set_transform(Vector2.ZERO,0.,Vector2(1.,.25))
    for r in [25.,18.,12.]: body.draw_circle(Vector2.ZERO,r,Color(0,0,0,.13))
    for leg in p.legs:
        var point := project(Vector3(leg.foot.x,leg.foot.y,0.))+offset
        body.draw_set_transform(point,0.,Vector2(1.,.38))
        body.draw_circle(Vector2.ZERO,7.+leg.foot.z*.28,Color(0,0,0,.54-.037*leg.foot.z))
    body.draw_set_transform(Vector2.ZERO)
    if dir.x < 0.: p.legs.reverse()
    for leg in p.legs:
        draw_leg(body,w.tex[0],leg,row,face,offset)
    draw_costume(body,w,pelvis,row,face,p.balance*dir.x*.038)

# Keep the jacket and face intact. Only the forearms correct the balance,
# pivoting at the cuffs of the short sleeves in the original illustration.
static func draw_costume(body: Node2D, w: Dictionary, pelvis: Vector2, row: int, face: float, tilt: float):
    var waist := [80.,73.,69.][row] as float
    var top := Vector2(139 if row == 0 else 417,row*192)
    var y := [72.,62.,59.][row] as float
    var edge := 16. if row == 0 else 18.
    var base := Transform2D(tilt,Vector2(face,1.),0.,pelvis)*Transform2D(0.,Vector2(0,-waist))
    for area in [Rect2(-48,0,96,y),Rect2(-edge,y,2.*edge,(90. if row==0 else waist+9.)-y)]:
        patch(body,w.tex[0],top,area,base)
    var swing: float = cos(TAU*(w.phase+.04))*w.get("load",1.)
    for side in [-1.,1.]:
        var area := Rect2(-48. if side < 0 else edge,y-2.,48.-edge,23.)
        var joint := Vector2(side*(23. if row == 0 else 25.),y)
        var angle: float = swing*(-side*.27*face if row == 0 else .17)
        var arm := Transform2D(angle,joint)*Transform2D(0.,-joint)
        patch(body,w.tex[0],top,area,base*arm)
