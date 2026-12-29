extends "res://painting.gd"

# The ends of "The datacenter" (Jars in src/campaigns.js). When the player ends up in a jar ("grid" in the omen), so
# do the other two: once the machines have written their name (scenes.gd), the three of them go for a walk among
# the mushrooms. When the machine forgets everything ("jacket"), Lu gives Hensen Juan his jacket back, and a Mi-Go
# takes him to his next adventure; what he shouts comes from the game, in its language.
const JARS = {
    "tall": {"size":Vector2(756,1344), "focus":Vector2(378,900), "path":1080., "scale":.48, "from":-620., "at":[166.,378.,570.]},
    "wide": {"size":Vector2(1344,756), "focus":Vector2(672,470), "path":628., "scale":.44, "from":-820., "at":[420.,650.,880.]},
}
const JACKET = {
    "tall": {"size":Vector2(756,1344), "focus":Vector2(400,900), "stood":Vector2(606,1115), "life":.80, "hover":Vector2(360,790), "small":.60, "off":Vector2(1000,-60), "bubble":Vector2(390,196), "text":34, "line":468.},
    "wide": {"size":Vector2(1344,756), "focus":Vector2(672,470), "stood":Vector2(857,689), "life":.66, "hover":Vector2(880,452), "small":.44, "off":Vector2(1560,-60), "bubble":Vector2(1145,196), "text":26, "line":235.},
}
const JAR = Vector2(428,594)
const FLIGHT = Vector2(548,876)
const FEET = Vector2(264,868) # of the man, in the cell of the flight
const AFTER = 7.2 # seconds the machines take
const WALK = 6.5 # how long the three take to come along
const TAKEN = 4.6 # the lamps blink, and he is in the air
const HOVERS = 6.
const LEAVES = 9.4
const LONG = 13.

var kind := ""
var says := ""

func setup(where: Node):
    super(where)
    mat.shader = preload("res://finale.gdshader")
    ground.color = Color("#070d14")
    air.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR

func read(omen: Dictionary, fresh: bool):
    var end: String = omen.get("end","")
    var now := end if end in ["grid","jacket"] and omen.get("kind","") == "migo" else ""
    if now == kind and not fresh: return
    kind = now
    says = omen.get("says","")
    if kind: start(-AFTER if kind == "grid" else 0.)
    else: stop()

func advance(delta: float):
    if not on(): return
    tick(delta,LONG)
    show_it()

func show_it():
    var which := "tall" if tall() else "wide"
    shot = (JARS if kind == "grid" else JACKET)[which]
    cover(piece("finale/"+("spores_" if kind == "grid" else "jacket_" if clock < TAKEN else "wave_")+which))

func paint_air():
    if not on() or clock < 0.: return
    if kind == "grid": stroll()
    else: fly()

# How far along they are: they come in from the left, one behind the other, and stop where they can be seen.
func along() -> float: return 1.-pow(1.-clampf(clock/WALK,0.,1.),1.6)

func stroll():
    var sheet := piece("finale/jars")
    for i in 3:
        var small: float = shot.scale*(.74 if i == 2 else 1.)
        var going := clock < WALK-.4
        var step := clock*(6. if going else 1.6)+i*1.9
        var foot := Vector2(shot.at[i]+shot.from*(1.-along()),shot.path+(18. if i == 1 else 0.)*shot.scale)
        var size := JAR*small
        air.draw_set_transform(foot,0.,Vector2(1.,.16))
        air.draw_circle(Vector2.ZERO,size.x*.42,Color(0,0,0,.38))
        # The metal sways with every step, and the liquid gives some light.
        var hop := absf(sin(step))*(7. if going else 2.)*small
        air.draw_set_transform(foot-Vector2(0,hop),sin(step)*(.035 if going else .010))
        air.draw_texture_rect_region(sheet,Rect2(Vector2(-size.x*.5,-size.y),size),Rect2(Vector2(i,int(step/PI)%2)*JAR,JAR))
        air.draw_set_transform(Vector2.ZERO)
        var tint: Color = [Color(.95,.97,1.),Color(1.,.78,.20),Color(.45,.75,1.)][i]
        air.draw_texture_rect(square.halo,Rect2(foot-Vector2(size.x*.8,size.y*1.35),Vector2(size.x*1.6,size.y*1.5)),false,Color(tint,.13+.03*sin(clock*2.+i)))

func fly():
    if clock >= TAKEN:
        var up := smoothstep(TAKEN,HOVERS,clock)
        var away := pow(clampf((clock-LEAVES)/(LONG-.6-LEAVES),0.,1.),2.)
        var foot: Vector2 = shot.stood.lerp(shot.hover,up).lerp(shot.off,away)+Vector2(0,sin(clock*3.)*7.*up)
        var small: float = lerpf(lerpf(shot.life,shot.small,up),shot.small*.7,away)
        var beat := int(clock*11.)%2
        air.draw_set_transform(foot,.10*away+.03*sin(clock*2.2)*up,Vector2(small,small))
        air.draw_texture_rect_region(piece("finale/flight"),Rect2(-FEET,FLIGHT),Rect2(Vector2(beat*FLIGHT.x,0),FLIGHT))
        air.draw_set_transform(Vector2.ZERO)
        if clock > HOVERS-.5 and away < .25: speak(minf(1.,(clock-HOVERS+.5)*3.)*(1.-away*4.))
    # All the lamps blink as they come for him.
    var blink := 1.-smoothstep(.12,.42,absf(clock-TAKEN))
    if blink > 0.: air.draw_rect(Rect2(Vector2.ZERO,shot.size),Color(.01,.01,.03,blink))

func speak(much: float):
    if says == "": return
    var font: Font = square.font
    var tall_text: int = shot.text
    var wide := minf(font.get_string_size(says,HORIZONTAL_ALIGNMENT_LEFT,-1,tall_text).x,shot.line)+4.
    var size := font.get_multiline_string_size(says,HORIZONTAL_ALIGNMENT_CENTER,wide,tall_text)
    var box := Rect2(shot.bubble-size*.5,size).grow(16.)
    air.draw_rect(box.grow(4.),Color(.08,.07,.10,much))
    air.draw_rect(box,Color(.98,.96,.88,much))
    air.draw_multiline_string(font,Vector2(shot.bubble.x-wide*.5,box.position.y+16.+font.get_ascent(tall_text)),says,HORIZONTAL_ALIGNMENT_CENTER,wide,tall_text,-1,Color(.10,.08,.12,much))
