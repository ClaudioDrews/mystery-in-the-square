extends RefCounted
# The intern of the notaries. He goes about with a box; when he sees the player he drops it, jumps, points and
# stamps his feet. In a conversation he only stamps when he is asked something. Alone again, he picks the box up.
# Beside the henchman he takes it up at once; before O Notarial he keeps still, and never stamps.

const WHO = "estagiario"
const FIRST = 400. # as he comes out of the hatch he sees whoever stands by
const NOTICE = 240.
const AWAY = 340. # farther than this he calms down, and may be startled again
const BESIDE = 300. # how close his bosses count as present, if the player sees them too
const COMES = .9 # seconds with the box in his arms before anything happens
const JUMP = [8,9,10,11,12,13,12,11,10,14,15]
const BEAT = .1
const STAMPS = 2.
const ANSWER = 1.2
const STEP = .13
const FALL = .22
const BOX = Vector2(36,7)

var square: Node
var part := "" # carry, jump, stamp, calm or lift
var clock := 0. # seconds in this part
var dropped := 0. # and since the box fell
var length := 0. # of the stamping
var side := 1. # where the player is
var wary := true
var met := false
var asked := 0
var night = null

func turn(to: String):
    part = to
    clock = 0.

func boss(id: String) -> bool:
    var w: Dictionary = square.bank.walkers[id]
    return w.here and square.link.seen(square,w.at) and w.at.distance_to(square.bank.walkers[WHO].at) < BESIDE

func reset(w: Dictionary):
    if part != "": w.led = false
    w.erase("act")
    turn("")
    wary = true
    met = false

func drop(to: String):
    dropped = 0.
    met = true
    wary = false
    turn(to)

func advance(delta: float):
    if not square.bank.walkers.has(WHO): return
    var w: Dictionary = square.bank.walkers[WHO]
    var state: Dictionary = square.link.state
    if not w.here or state.get("game") != night:
        reset(w)
        night = state.get("game")
        if not w.here: return
    if part == "":
        turn("carry")
        asked = int(state.get("guests",{}).get(WHO,{}).get("asked",0))
    clock += delta
    dropped += delta
    var gap: float = w.at.distance_to(square.hero)
    var talking: bool = square.dialogue and square.speaker == WHO
    var questions := int(state.get("guests",{}).get(WHO,{}).get("asked",0))
    var question := questions > asked
    asked = questions
    if gap > AWAY: wary = true
    match part:
        "carry":
            if w.errand: pass
            elif talking: drop("jump" if wary else "calm")
            elif wary and not square.dialogue and not square.link.covered and clock > COMES and gap < (NOTICE if met else FIRST): drop("jump")
        "jump":
            if clock > JUMP.size()*BEAT:
                length = STAMPS
                turn("calm" if boss("notarial") or boss("capanga") else "stamp")
        "stamp":
            if clock > length: turn("calm")
        "calm":
            if talking:
                if question and not boss("notarial") and not boss("capanga"):
                    length = ANSWER
                    turn("stamp")
            elif gap > AWAY or boss("capanga") and not boss("notarial") and clock > .5: turn("lift")
        "lift":
            if clock > .35:
                turn("carry")
                w.led = false
                w.pace = 0.
                # Near his place he goes on with his rounds; from farther off he is sent back (link.gd).
                if w.at.distance_to(square.link.place_of(square,WHO,square.link.attending.get(WHO,Vector2i.ZERO))) < 40.:
                    square.link.settle(square,WHO)
                    w.rest = 0.
    if part == "carry":
        # Standing, he still has the box in his arms.
        w.act = {"row":1, "frame":0, "side":1., "box":null}
        return
    w.led = true # he stays by his box
    w.errand = false
    w.moving = false
    w.speed = 0.
    if absf(square.hero.x-w.at.x) > 12.: side = signf(square.hero.x-w.at.x)
    var frame := 0
    match part:
        "jump": frame = JUMP[mini(int(clock/BEAT),JUMP.size()-1)]
        "stamp": frame = 16+int(clock/STEP)%4
        "lift": frame = 8
        "calm": if talking: frame = [0,2,2,3,3,1,4,4,5,5,0,6,6,7,7,1][int(clock*2.6)%16]
    var fall := clampf(dropped/FALL,0.,1.)
    var up := 40.*(1.-fall*fall)+(5.*sin((dropped-FALL)/.16*PI) if dropped > FALL and dropped < FALL+.16 else 0.)
    w.act = {"row":3, "frame":frame, "side":side, "box":BOX*Vector2(side,1.)-Vector2(0,up)}
