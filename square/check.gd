extends SceneTree

const Places = preload("res://places.gd")
var failures := 0

func expect(ok: bool, msg: String):
    if not ok:
        push_error(msg)
        failures += 1

func press(scene: Node, key: Key):
    var event := InputEventKey.new()
    event.keycode = key
    event.pressed = true
    scene._unhandled_key_input(event)

func _initialize():
    call_deferred("check")

# Flood the walking mask from the player's feet, on a 16 px lattice.
func flood(scene: Node) -> Dictionary:
    var start := Vector2i((scene.hero/16).floor())
    var seen := {start:true}
    var frontier := [start]
    var index := 0
    while index < frontier.size():
        var cell: Vector2i = frontier[index]
        index += 1
        for step in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
            var next: Vector2i = cell+step
            if seen.has(next) or not scene.free_at(Vector2(next*16)+Vector2(8,8)): continue
            seen[next] = true
            frontier.append(next)
    return seen

# The companion must not backtrack to a sample already passed. Check the
# trail separately from the sideways offset that keeps Christopher visible.
func check_follow(scene: Node):
    for heading in [Vector2.RIGHT,Vector2.LEFT,Vector2.UP,Vector2.DOWN]:
        for fps in [24,60,120]:
            scene.hero = Vector2(3200,1100)
            scene.dog = scene.hero-heading*54.
            scene.dog_offset = 0.
            scene.trail.clear()
            for i in 10: scene.trail.append(scene.dog.lerp(scene.hero,i/9.))
            for i in fps/2:
                var start: Vector2 = scene.hero
                var before: Vector2 = scene.dog
                scene.walk(heading,1./fps)
                var movement: Vector2 = scene.hero-start
                expect(movement.distance_to(heading*scene.PACE/fps) < .01, "Follow test hit an obstacle")
                expect((scene.dog-before).distance_to(movement) < .01,
                    "Dog stutter at %d Hz going %s" % [fps,heading])
    if scene.cast.bodies.has("trot"):
        var poses = scene.cast.bodies.trot
        expect(poses.size() == 4,"Four full trot drawings")
        for pose in poses:
            expect(pose.size() == 1 and pose[0][2].end.y == 0., "Dog baseline")
            expect(pose[0][2].size.is_equal_approx(pose[0][1].size*.52), "Keep dog proportions")

# One sector fails at a time, flickering first; the rest of the square keeps its light.
func check_blackout(scene: Node):
    var sectors = scene.sectors
    for q in 4:
        expect(scene.lamps.any(func(l): return l.sector == q),"No lamp in sector %d" % q)
    for step in 4:
        press(scene,KEY_L)
        var q: int = sectors.failing
        expect(q >= 0 and not sectors.dark[q],"The sector flickers before it goes out")
        var lowest := 1.
        for i in 50:
            scene.advance(.025)
            lowest = minf(lowest,sectors.power(q))
        expect(lowest < .5 and not sectors.dark[q],"Flicker of sector %d" % q)
        for i in 30: scene.advance(.025)
        expect(sectors.dark.count(true) == step+1 and sectors.dark[q],"One more sector dark")
        for lamp in scene.lamps:
            expect(lamp.light == (0. if sectors.dark[lamp.sector] else 1.),"Lamp of sector %d" % lamp.sector)
        for o in 4:
            for spot in scene.Sectors.PLACES[o]:
                var at: Vector2 = scene.to_map(Vector2(spot.x*2.-33.,(spot.y-3.)*3.6-36.))
                expect(sectors.sector_at(at) == o,"Place in the wrong sector")
                expect(absf(sectors.darkness(at)-float(sectors.dark[o])) < .02,"Darkness of sector %d" % o)
    expect(sectors.all_dark(),"The whole square is dark")
    var places := {}
    for i in 200:
        sectors.draw_order()
        places[sectors.order.find(sectors.CENTER)] = true
    expect(not places.has(0) and places.size() == 3,"The lights never start to go out in the center")
    press(scene,KEY_L)
    for i in 12: scene.advance(.025)
    # A sector about to fail falters now and then, and most of the time gives its full light.
    sectors.waning = 1
    var weakest := 1.
    var full := 0
    var dimmest := 0.
    for i in 148:
        scene.advance(.025)
        weakest = minf(weakest,sectors.power(1))
        full += int(sectors.power(1) > .99)
        dimmest = maxf(dimmest,sectors.outage().y)
        expect(sectors.power(0) == 1.,"Only one sector falters")
    expect(dimmest > .5 and sectors.outage().x == 0.,"The ground dims with them: %.2f" % dimmest)
    expect(weakest < .7 and full > 100,"The lamps falter: %.2f, %d" % [weakest,full])
    sectors.waning = -1
    expect(sectors.outage() == Vector4.ZERO and sectors.failing < 0,"The power comes back")

# Measure both contacts in world coordinates, including the route corners.
func check_stilts(scene: Node):
    var bank = scene.bank
    var rig = bank.Stilts
    for fps in [24,60,120]:
        var w: Dictionary = bank.walkers["Perna de Pau"].duplicate(true)
        var anchors := {}
        var turns := 0
        var steps := 0
        var slip := 0.
        var length_error := 0.
        var unsupported := 0
        var peak := 0.
        var blocked := 0
        for tick in 60*fps:
            var next: int = w.next
            bank.move(w,1./fps,Vector2.ZERO,false)
            if w.next != next: turns += 1
            var pose: Dictionary = rig.pose(w)
            for leg in pose.legs:
                var tip: Vector2 = w.at+rig.project(leg.foot)
                var length: float = leg.knee.distance_to(leg.foot)
                length_error = maxf(length_error,absf(length-rig.POLE))
                peak = maxf(peak,leg.foot.z)
                if leg.foot.z > 0.:
                    anchors.erase(leg.side)
                elif not anchors.has(leg.side):
                    anchors[leg.side] = tip
                    if not scene.open_at(tip): blocked += 1
                    steps += 1
                else:
                    slip = maxf(slip,tip.distance_to(anchors[leg.side]))
            if anchors.is_empty(): unsupported += 1
            if turns == w.route.size(): break
        expect(turns == w.route.size() and steps > 40,"Full stilt circuit")
        expect(blocked == 0,"Stilts on obstacles: %d" % blocked)
        expect(slip < .05,"Planted pole slid %.3f px at %d Hz" % [slip,fps])
        expect(length_error < .001,"Pole changed length")
        expect(unsupported == 0 and peak > 7.9,"Keep one pole down while the other clears the ground")
        print("Stilts at %d Hz: %d placements, max slip %.4f px" % [fps,steps,slip])
    var w = bank.walkers["Perna de Pau"]
    for i in 25: bank.advance(1./60.,Vector2.ZERO,"")
    var at: Vector2 = w.at
    for i in 15: bank.advance(1./60.,at,"")
    var still: Dictionary = rig.pose(w)
    expect(w.at == at and still.legs.all(func(l): return l.foot.z == 0.),"Both poles land on approach")

# The walkers of the bank stay on open ground, take real steps and stop for Cláudio.
func check_bank(scene: Node):
    check_stilts(scene)
    var bank = scene.bank
    expect(bank.walkers.size() == bank.CAST.size()+bank.TALE.size()+bank.GUIDE.size(),"Every character of the bank has a sheet")
    var away := Vector2(100,100)
    for one in bank.CAST: bank.walkers[one].here = true
    for id in bank.CAST:
        var w = bank.walkers[id]
        if w.seat:
            check_bench(scene,id)
            continue
        for lines in [scene.lines,scene.lines.en]:
            expect(lines[id].size() >= 5 and (w.walk or lines.dark.has(id)),"At least five lines for "+id)
            var said := {}
            for i in lines[id].size():
                bank.listen("",0.)
                bank.listen(id,.1)
                said[bank.line(id,lines,false)] = true
            expect(said.size() == lines[id].size(),id+" repeats a line too soon")
            # The weather gets one line in four and takes none of the others away.
            for sky in ["clear","drizzle","rain"] if w.walk else scene.WEATHER: # the walk has no fog
                said = {}
                for i in 8:
                    bank.heard[id] = i
                    said[bank.line(id,lines,false,sky)] = true
                expect(said.size() == 7 and said.has(lines.sky[sky][id]),id+" on the weather: "+sky)
            if w.walk: continue # and no blackouts
            bank.heard[id] = 3
            expect(bank.line(id,lines,true,"fog") == lines.sky.birds[id],id+" on the birds")
            var gloom := {}
            for i in 2:
                bank.listen("",0.)
                bank.listen(id,.1)
                gloom[bank.line(id,lines,true)] = true
            expect(gloom.has(lines.dark[id]),id+" remarks on the dark")
        # The walk may have lines of its own, and only the walk says them.
        for lines in [scene.lines,scene.lines.en]:
            for walking in [false,true]:
                bank.free = walking
                var said := {}
                for i in 24:
                    bank.heard[id] = i
                    said[bank.line(id,lines,false)] = true
                var own: Array = lines.walk.get(id,[]) if walking else lines[id]
                expect(own.is_empty() or said.size() == own.size() and own.all(func(t): return said.has(t)),"The lines of %s, walking: %s" % [id,walking])
        bank.free = false
        expect(bank.sheet(w)[0].get_height() == int(w.cell.y)*4,"Sheet size of "+id)
        var sheet: Image = Image.load_from_file(w.path)
        for row in 4:
            var frames := {}
            for f in int(w.rows[w.names[row]]):
                frames[sheet.get_region(Rect2i(Vector2i(Vector2(f,row)*w.cell),Vector2i(w.cell))).get_data()] = true
            expect(frames.size() >= (1 if w.ghost and row < 3 else 3),"Repeated steps for %s, row %d" % [id,row])
        for other in bank.walkers.values(): other.here = other == w
        w.stay = 1e9
        var blocked := 0
        var travelled := 0.
        for i in 9000:
            var before: Vector2 = w.at
            bank.advance(.05,away,"")
            travelled += before.distance_to(w.at)
            if not scene.open_at(w.at): blocked += 1
        expect(blocked == 0 and travelled > 2000,"%s crosses an obstacle %d times" % [id,blocked])
        w.rest = 0.
        var still: Vector2 = w.at
        bank.advance(.05,w.at,"")
        expect(w.at == still,id+" stops for Cláudio")

# The man on the bench never leaves it and says what the game hands him.
func check_bench(scene: Node, id: String):
    var bank = scene.bank
    var at: Vector2 = bank.walkers[id].at
    bank.advance(5.,Vector2.ZERO,"")
    bank.dusk()
    expect(bank.walkers[id].at == at and id in bank.present(),"The man stays on his bench")
    for one in bank.CAST: bank.walkers[one].here = true
    expect(scene.lines[id].size() >= 5 and scene.lines.en[id].size() >= 5,"Lines of the man on the bench")
    bank.hints = ["a","b","c"]
    var said := {}
    for i in 3:
        bank.heard[id] = i
        said[bank.line(id,scene.lines,true,"rain")] = true
    expect(said.size() == 3,"The hints of the man on the bench")
    bank.hints = []
    expect(scene.free_at(at+Vector2(0,40)) or scene.free_at(at+Vector2(-60,20)),"Room to stand by the bench")

# Guests come a few at a time, out of sight, everyone in turn; ghosts may simply appear.
func check_visits(scene: Node):
    seed(5)
    var bank = scene.bank
    var hero: Vector2 = scene.hero
    var frame := Rect2(hero-Vector2(700,500),Vector2(1400,1000))
    var seen := func(at): return frame.has_point(at)
    var all := {}
    bank.dusk()
    expect(bank.present() == [bank.SITTER],"The night begins without guests")
    var alone := 0
    var before := {}
    for i in 24000:
        bank.visits(.1,hero,seen)
        bank.advance(.1,hero,"")
        var now: Array = bank.present()
        expect(now.size()-1 <= bank.most,"Too many guests at once")
        for id in now:
            all[id] = true
            if not before.has(id) and not bank.walkers[id].ghost: expect(not frame.has_point(bank.walkers[id].at),id+" appears out of thin air")
        for id in before:
            if not id in now and not bank.walkers[id].ghost: expect(not frame.has_point(bank.walkers[id].at),id+" vanishes in plain sight")
        before = {}
        for id in now: before[id] = true
    expect(all.size() == bank.CAST.values().filter(func(c): return not c.has("walk")).size(),"Every guest comes in the end")
    # When the game says who is about tonight, nobody else comes, however long the night.
    bank.company = ["Perna de Pau","Dama da Vela"]
    bank.dusk()
    all = {}
    for i in 9000:
        bank.visits(.1,hero,seen)
        bank.advance(.1,hero,"")
        for id in bank.present(): all[id] = true
    expect(all.size() == 3 and all.has("Perna de Pau") and all.has("Dama da Vela"),"Only the company of tonight: %s" % [all.keys()])
    bank.company = null
    # One night says little about it, so several are counted.
    for night in 5:
        seed(100+night)
        bank.dusk()
        for i in 6000:
            bank.visits(.1,hero,seen)
            bank.advance(.1,hero,"")
            if bank.present().size() == 1: alone += 1
    expect(alone > 300,"The square is sometimes without guests: %d of 30000" % alone)
    for id in bank.CAST:
        bank.walkers[id].here = true
        bank.walkers[id].shown = 1.

# The walk: groups of four to seven cross the square from corner to corner, and ghosts come one at a time.
func check_parade(scene: Node):
    var bank = scene.bank
    var hero: Vector2 = scene.hero
    for spot in [hero,scene.to_map(Vector2(20,20)),Vector2(-9000,-9000)]:
        seed(11)
        var frame := Rect2(spot-Vector2(700,500),Vector2(1400,1000))
        var seen := func(at): return frame.has_point(at)
        bank.free = true
        bank.dusk()
        var came := {}
        var before := {}
        var most := 0
        var off := 0
        var halts := 0
        var groups := {}
        var busy := 0
        for i in 36000: # an hour
            bank.visits(.1,spot,seen)
            bank.advance(.1,spot,"")
            var now := {}
            var ghosts := 0
            for id in bank.present():
                var w = bank.walkers[id]
                if w.seat: continue
                if w.ghost: ghosts += 1
                else:
                    now[id] = w.at
                    if not scene.open_at(w.at): off += 1
                    if w.rest > 0. and w.way > 0: halts += 1
                    if not before.has(id): expect(not seen.call(w.at),id+" appears out of thin air")
                came[id] = true
            for id in before:
                if not now.has(id): expect(not seen.call(before[id]),id+" vanishes in plain sight")
            expect(ghosts <= 1,"One ghost at a time")
            most = maxi(most,now.size())
            if now.size() >= 4: busy += 1
            groups[now.size()] = true
            before = now
        expect(most <= 7 and most >= 6 and busy > 9000,"Groups of four to seven: at most %d, four or more for %d of 36000" % [most,busy])
        expect(off == 0 and halts > 0,"They keep to the paths (%d) and stop on the way (%d)" % [off,halts])
        expect(came.size() == bank.CAST.size()-1,"Everybody comes within the hour: %d" % came.size())
    # The next night is an ordinary one again.
    bank.free = false
    bank.dusk()
    for id in bank.CAST:
        var w = bank.walkers[id]
        expect(w.seat or w.route == w["round"] and w.halts.is_empty(),id+" is back on the usual round")

# The birds arrive over Cláudio, sleep in their trees and burst out when disturbed.
func check_birds(scene: Node):
    var birds = scene.birds
    var hero: Vector2 = scene.hero
    var fly := func(): return birds.flock.filter(func(b): return b.is == birds.FLY).size()
    var asleep := func(): return birds.flock.filter(func(b): return b.is == birds.PERCH).size()
    expect(birds.roosts.size() >= 4,"Trees for the birds: %d" % birds.roosts.size())
    birds.dusk()
    var passed := 0
    for i in 2400:
        birds.advance(1./30.)
        passed = maxi(passed,birds.airborne)
    expect(passed > 60,"Only %d birds cross the view at dusk" % passed)
    expect(asleep.call() > birds.COUNT*.6,"The birds settle in their trees")
    birds.settle()
    for i in birds.roosts: birds.calm[i] = 0.
    birds.restless = 99.
    var t = scene.trees[birds.roosts[0]]
    scene.hero = t.center+Vector2(0,40)
    birds.advance(.1)
    expect(fly.call() > 5,"They burst out over whoever walks under them")
    birds.settle()
    birds.dark()
    expect(fly.call() == birds.COUNT,"All of them wake in the dark")
    for i in 1500: birds.advance(1./30.)
    expect(asleep.call() > birds.COUNT*.6,"They go back to sleep")
    scene.hero = hero

# In the period cases alone: around the pond and over a few lawns, green and yellow, and fewer of them in the rain.
func check_fireflies(scene: Node):
    var flies = scene.fireflies
    expect(not flies.visible,"No fireflies unless the case has them")
    flies.visible = true
    expect(flies.swarm.size() > flies.POND+flies.PATCHES*flies.EACH*.8,"Only %d fireflies" % flies.swarm.size())
    expect(flies.swarm.slice(0,flies.POND).all(func(f): return flies.by_water(f.home)),"Some of them stay by the pond")
    expect(flies.swarm.all(func(f): return flies.lawn(f.home)),"And all over grass")
    for tint in [flies.GREEN,flies.YELLOW]: expect(flies.swarm.filter(func(f): return f.tint == tint).size() > 50,"Of both colours")
    var falling: float = scene.falling
    var lit := {}
    var far := 0.
    for rain in [0.,1.]:
        scene.falling = rain
        lit[rain] = 0
        for i in 60:
            flies.advance(.25)
            for f in flies.swarm:
                lit[rain] += int(flies.shine(f) > .3)
                far = maxf(far,flies.ground(f).distance_to(f.home))
    expect(lit[1.] > 0 and lit[1.] < lit[0.]*.6,"Fewer in the rain: %d of %d" % [lit[1.],lit[0.]])
    expect(lit[0.] < flies.swarm.size()*60*.7 and far < 80.,"They glow by turns, near their place")
    scene.falling = falling
    flies.visible = false

# She, the quarrel, nobody, and she again; only while somebody can see it.
func check_window(scene: Node):
    var pane = scene.pane
    var hero: Vector2 = scene.hero
    pane.dusk()
    for i in 600: pane.advance(.1)
    expect(not pane.active(),"The window waits until it is in the picture")
    scene.hero = scene.standing(Vector2(-2,34))
    pane.tonight = false
    for i in 400: pane.advance(.1)
    expect(not pane.active(),"A night without her")
    pane.tonight = true
    var acts := []
    for i in 700:
        pane.advance(.1)
        var act := ("she" if pane.her > .9 else "")+("he" if pane.him > .9 else "")
        if (act != "" or not pane.active()) and (acts.is_empty() or acts[-1] != act): acts.append(act)
    expect(pane.get_index() < scene.depth.get_index() and pane.z_index == 0,"The window lies behind people")
    pane.her = 1.
    scene.hero = Vector2(pane.PANE.get_center().x,pane.PANE.end.y+40.)
    expect(pane.watched(),"She looks back at whoever is close")
    scene.hero.y += 400.
    expect(not pane.watched(),"But not from afar")
    expect(str(acts).contains('"she", "shehe"') and acts.rfind("she") > acts.find("shehe"),"The story in the window: "+str(acts))
    scene.hero = hero

func check_strolls(scene: Node):
    var bank = scene.bank
    var away := Vector2.ZERO
    var homes: Dictionary = scene.people.duplicate()
    for id in homes:
        var w = bank.residents[id]
        expect(scene.cast.bodies.has(id+("3" if w.route[0].x == w.route[1].x else "2")),"Missing walk for "+id)
        for other in bank.walkers.values():
            var path = other.route
            if other.exit: path = other["round"]
            for i in range(1,path.size()+int(not other.exit.is_empty())):
                var ends := Geometry2D.get_closest_points_between_segments(w.route[0],w.route[1],path[i-1],path[i%path.size()])
                expect(other.seat or ends[0].distance_to(ends[1]) > 40.,"Route crossing for "+id)
        for fps in [24,60,120]:
            var copy: Dictionary = w.duplicate(true)
            var turns := 0
            for i in (fps*30):
                var previous: Vector2 = copy.at
                var phase: float = copy.phase
                var way: int = copy.way
                bank.move(copy,1./fps,away,false)
                var distance: float = scene.ground_motion(copy.at-previous).length()
                if not scene.open_at(copy.at):
                    expect(false,"Blocked route for "+id)
                    break
                var error := wrapf(copy.phase-phase-distance/copy.stride,-.5,.5)
                if absf(error) > .001:
                    expect(false,"Stride drift for "+id)
                    break
                if way != copy.way: turns += 1
                if turns == 2: break
            expect(turns == 2 and copy.at == homes[id],"Round trip for "+id)
        w.rest = 0.
        bank.move(w,.1,away,false)
        var stop: Vector2 = w.at
        var paused: float = w.phase
        bank.move(w,.1,away,true)
        bank.move(w,.1,stop,false)
        expect(w.at == stop and w.phase == paused and not w.moving,"Stop and talk for "+id)
        bank.move(w,.1,away,false)
        expect(w.moving and w.at != stop,"Resume after talking for "+id)
    bank.meet(homes)
    for w in bank.residents.values(): w.rest = 0.
    bank.stroll(.1,away,"",scene.people)
    scene.sync_actors(.1)
    for id in homes:
        expect(scene.people[id] != homes[id] and scene.actors[id].position == scene.people[id].round(),"Walking position for "+id)
    for id in homes: scene.people[id] = homes[id]
    bank.meet(homes)
    scene.sync_actors(.1)

# Stands in for the game's page: a grid where only the cells of `open` can be entered.
class Page:
    var held := "0,0,0"
    var talk := ""
    var rev := 1
    var me := Vector2i(16,23)
    var steps := []
    var clicks := []
    var pointer := ","
    var dark := {"Q1":false,"Q2":false,"Q3":false,"Q4":false}
    var ents := {"bento":Vector2i(30,13),"fiscal":Vector2i(9,4),"tereza":Vector2i(14,14),
        "guri":Vector2i(17,8),"leitor":Vector2i(16,18),"lu":Vector2i(17,21)}
    var unseen := []
    var gone := []
    var weather := "fog"
    var lead := "claudio"
    var game := 1
    var chatter = null
    var map := "0"
    var side := "0"
    var guests := {}
    var items := []
    var omen = null
    var screening = null
    var stroll := false
    var words := {}
    var escort := false
    var guide = null
    var coronel = null
    var ze = null
    var miss = null
    var fireflies := false
    func frame() -> String:
        var now := ",".join([held,talk,str(rev),pointer,"1",map,"0",side])
        pointer = ","
        return now
    func state() -> String:
        var people := {}
        for id in ents: people[id] = {"x":ents[id].x,"y":ents[id].y,"vis":not id in unseen and not id in gone,"gone":id in gone,"name":id,"near":false,"suspect":false}
        return JSON.stringify({"me":{"x":me.x,"y":me.y},"ents":people,"dark":dark,"rain":true,"weather":weather,"lang":"en","lead":lead,"game":game,"chatter":chatter,"guests":guests,"items":items,"omen":omen,"screening":screening,"stroll":stroll,"words":words,"escort":escort,"guide":guide,"coronel":coronel,"ze":ze,"miss":miss,"fireflies":fireflies,"scene":{"x":17,"y":15,"name":"Scene"}})
    func step(x: int, y: int) -> String:
        steps.append(Vector2i(x,y))
        me = Vector2i(x,y)
        rev += 1
        return "%d,%d" % [x,y]
    var lively := true
    func moving(on: bool): lively = on
    var events := []
    func tune(): return -1.
    func event(what: String): events.append(what)
    var item_click := false
    func click(x: int, y: int, item := false):
        clicks.append(Vector2i(x,y))
        item_click = item

# The square driven by the game: cells, walks, dialogue, blackouts and clicks.
# The nights of a case, each group of checks in a square of its own.
func check_nights(which: Callable):
    var scene = load("res://square.tscn").instantiate()
    var page := Page.new()
    scene.link.host = page
    root.add_child(scene)
    scene.set_process(false)
    root.size = Vector2i(1400,1000)
    var run := func(seconds: float):
        for i in int(seconds*30.): scene._process(1./30.)
    run.call(.1)
    which.call(scene,page,run)
    scene.queue_free()

# The companion of a clear crime keeps up with him, never runs off, and is never in his way.
func check_escort(scene: Node, page: Page, run: Callable):
    var link = scene.link
    page.escort = true
    page.rev += 1
    run.call(4.)
    var gap := func() -> float: return ((scene.hero-scene.people.Lu)*scene.bank.GROUND).length()
    for held in ["1,0,0","-1,0,0","0,1,1","0,-1,1","1,0,1"]:
        page.held = held
        var most := 0.
        for i in 90:
            scene._process(1./30.)
            most = maxf(most,gap.call())
        page.held = "0,0,0"
        expect(most < 420.,"She falls %d px behind going %s" % [most,held])
        run.call(4.)
        expect(gap.call() < link.COMES+2. and not link.walking.has("Lu"),"She stands by him: %d" % gap.call())
    # Wherever the game has her cell, and after she has spoken, she stays.
    for talk in ["","lu",""]:
        page.talk = talk
        page.ents.lu = page.me+Vector2i(-9 if page.me.x > 16 else 9,0)
        page.rev += 1
        var most := 0.
        for i in 120:
            scene._process(1./30.)
            most = maxf(most,gap.call())
        expect(most < link.COMES+30.,"She does not leave: %d" % most)
    scene.people.Lu = scene.hero+Vector2(20,0)
    expect(scene.free_at(scene.hero+Vector2(10,0),scene.hero),"She never blocks him")

func check_link():
    var scene = load("res://square.tscn").instantiate()
    var page := Page.new()
    var link = scene.link
    link.host = page
    root.add_child(scene)
    scene.set_process(false)
    var run := func(seconds: float):
        for i in int(seconds*30.): scene._process(1./30.)
    run.call(.1)
    expect(link.cell_at(scene,scene.hero) == page.me,"Cláudio starts in the game's cell")
    for y in range(3,24): for x in 34:
        expect(link.cell_at(scene,link.middle(scene,Vector2i(x,y))) == Vector2i(x,y),"Grid round trip")
    for id in page.ents:
        var near: float = scene.people[link.IDS[id]].distance_to(link.middle(scene,page.ents[id]))
        expect(near < 130.,"%s stands %d px from the cell" % [id,near])
    # Held keys walk him, and each new cell is told once.
    page.held = "0,1,0"
    run.call(3.)
    page.held = "0,0,0"
    expect(page.steps.size() > 0 and page.steps[-1] == link.cell_at(scene,scene.hero),"Steps told to the game")
    var told: int = page.steps.size()
    run.call(1.)
    expect(page.steps.size() == told,"Standing still costs no step")
    # The game moves him (a click on the map) and he walks there without paying again.
    var from: Vector2 = scene.hero
    page.me = page.me+Vector2i(0,-2)
    page.rev += 1
    run.call(.3)
    expect(scene.hero != from and scene.hero.distance_to(from) < 120.,"He walks, not jumps")
    run.call(5.)
    expect(link.cell_at(scene,scene.hero) == page.me and page.steps.size() == told,"He arrives where the game has him")
    # Fireflies come and go with the case.
    for there in [true,false]:
        page.fireflies = there
        page.rev += 1
        run.call(.1)
        expect(scene.fireflies.visible == there,"Fireflies only where the game has them")
    # The weather of the game: there at once when it starts, coming in slowly later.
    expect(scene.weather == "fog" and scene.mist == 1. and scene.falling == 0.,"The game opens in fog")
    page.weather = "drizzle"
    page.rev += 1
    run.call(1.)
    expect(scene.mist < 1. and scene.mist > .5 and scene.falling > 0.,"The fog lifts slowly")
    run.call(12.)
    expect(scene.mist == 0. and is_equal_approx(scene.falling,.3) and not scene.fog.visible,"Only drizzle is left")
    # A resident who changes place walks there on open ground.
    page.ents.lu = Vector2i(16,14)
    page.rev += 1
    var inside := 0
    for i in 1500:
        scene._process(1./30.)
        if not scene.open_at(scene.people.Lu): inside += 1
    expect(scene.people.Lu.distance_to(link.middle(scene,page.ents.lu)) < 130.,"Lu arrives")
    expect(inside < 8,"Lu crosses an obstacle for %d frames" % inside)
    expect(not scene.bank.residents.Lu.moving,"Lu stops walking")
    # A missing pose leaves only the shadow and the name in the picture.
    for id in scene.people: for heading in [-1,0,1]:
        var pose: String = id+str(scene.cast.stride_row(id,heading))
        expect(scene.cast.bodies.has(pose) and scene.cast.bodies[pose].size() > 0,"%s has no body going %d" % [id,heading])
    # One cell at a time she walks without stopping, and what she says shows over her.
    # In sight of Cláudio, or she would skip the way.
    var row := page.me.y
    var small := root.size
    root.size = Vector2i(1400,1000)
    page.ents.lu = Vector2i(12,row)
    page.rev += 1
    run.call(40.)
    var halts := 0
    for i in 3:
        page.ents.lu += Vector2i(1,0)
        page.rev += 1
        for j in 60:
            scene._process(1./30.)
            if not scene.bank.residents.Lu.moving: halts += 1
    expect(halts < 45,"Lu stops for %d frames between cells" % halts)
    page.chatter = {"who":"lu","text":"Hello."}
    page.rev += 1
    run.call(.1)
    expect(link.remark(scene) == ["Lu","Hello."],"What Lu says to a regular")
    page.chatter = null
    # The page may draw less while the view stands still, and hears of it when it moves.
    run.call(4.)
    expect(not page.lively,"The view stands still: fewer frames")
    page.held = "1,0,0"
    run.call(.1)
    expect(page.lively,"Cláudio walks: all frames")
    page.held = "0,0,0"
    run.call(2.)
    # The map shows who stands under a light, and the scene.
    page.map = "1"
    run.call(.1)
    expect(link.atlas and link.pins(scene).size() == 7,"Seven pins on the map")
    page.map = "0"
    # The figures move above the panel of a conversation, also one without a speaker.
    page.talk = "me"
    run.call(1.)
    expect((scene.hero-scene.view_corner()).y < scene.view.y*.42,"Cláudio stands clear of the panel")
    expect(not scene.dialogue,"Nobody gestures when nobody talks")
    # A column at the right: the figures stand in the middle of what it leaves.
    page.side = "0.38"
    run.call(1.5)
    var stands: float = (scene.hero.x-scene.view_corner().x)/scene.view.x
    expect(absf(stands-.31) < .02,"The column leaves him in sight: %.2f" % stands)
    page.side = "0"
    run.call(1.5)
    page.talk = ""
    # Somebody who ends up against Cláudio does not hold him there, and whoever stands in his way is walked around.
    var stood_at: Vector2 = scene.hero
    var was: Vector2 = scene.people["Seu Bento"]
    var roomy := func(at: Vector2) -> bool:
        for x in range(-180,181,20): for y in range(-180,181,20): if not scene.free_at(at+Vector2(x,y)): return false
        return true
    for y in range(900,3200,60): for x in range(700,5600,60):
        if scene.hero == stood_at and roomy.call(Vector2(x,y)): scene.hero = Vector2(x,y)
    expect(scene.hero != stood_at,"Open ground to try the walk")
    for way in [Vector2.UP,Vector2.DOWN,Vector2.LEFT,Vector2.RIGHT]:
        var origin: Vector2 = scene.hero
        for gap in [Vector2(4,3),way*70.]:
            scene.people["Seu Bento"] = origin+gap
            scene.hero = origin
            for i in 60: scene.walk(way,1./30.)
            expect((scene.hero-origin).dot(way) > 100.,"Cláudio gets past somebody %s going %s: %d px" % [gap,way,(scene.hero-origin).dot(way)])
        scene.hero = origin
    scene.people["Seu Bento"] = was
    # Straight into the posts and the trunks: he goes around them instead of standing there.
    var passed := 0
    var tried := 0
    for thing in scene.lamps.map(func(l): return l.position)+scene.trees.map(func(t): return t.node.position):
        for way in [Vector2.UP,Vector2.DOWN,Vector2.LEFT,Vector2.RIGHT]:
            var origin: Vector2 = thing-way*90.
            if not scene.free_at(origin) or not scene.free_at(thing+way*90.): continue
            tried += 1
            scene.hero = origin
            for i in 60: scene.walk(way,1./30.)
            if (scene.hero-origin).dot(way) > 110.: passed += 1
    print("Around posts and trunks: %d of %d" % [passed,tried])
    expect(passed > tried*.9,"He gets around posts and trunks: %d of %d" % [passed,tried])
    scene.hero = stood_at
    # On a phone held upright the view goes past the lower edge of the map to keep him above the
    # buttons. Names and taps follow view_corner, so the camera must really show that place.
    root.size = Vector2i(780,1560)
    stood_at = scene.hero
    scene.hero = Vector2(stood_at.x,scene.extent.y-420.)
    scene.sync_actors(.1)
    scene.camera.force_update_scroll()
    expect(scene.view_corner().y+scene.view.y > scene.extent.y+40.,"The upright view passes the lower edge")
    expect(scene.hero.y-scene.view_corner().y < scene.view.y*.7,"Cláudio stands above the buttons")
    var off: float = scene.camera.get_screen_center_position().distance_to(scene.view_corner()+scene.view*.5)
    expect(off < 2.,"The camera shows what the names and taps count on: %.0f px off" % off)
    scene.hero = stood_at
    root.size = small
    page.unseen = ["lu"]
    page.talk = "tereza"
    page.dark.Q2 = true
    page.dark.Q4 = true
    page.rev += 1
    run.call(1.)
    expect(not scene.actors.Lu.visible,"The game hides Lu")
    expect(scene.dialogue and scene.speaker == "Dona Tereza","Who is talking")
    run.call(5.)
    expect(scene.sectors.dark == [false,true,false,true],"Blackouts of the game")
    page.talk = ""
    page.pointer = "0.5,0.5"
    run.call(.1)
    expect(page.clicks.size() == 1 and not scene.dialogue,"A click finds its cell")
    # Where figures overlap, the closest one is meant, and a thing at somebody's feet can be clicked.
    var people: Dictionary = scene.people.duplicate()
    var middle: Vector2 = scene.view_corner()+scene.view/2.
    var pair := ["Leitor","Dona Tereza"]
    var ids := ["leitor","tereza"]
    for id in scene.people: scene.people[id] = middle+Vector2(4000,4000)
    scene.people[pair[0]] = middle+Vector2(-20,48)
    scene.people[pair[1]] = middle+Vector2(20,48)
    for name in pair: scene.actors[name].visible = true
    for i in 2:
        link.point(scene,(scene.people[pair[i]]+Vector2(0,-48)-scene.view_corner())/scene.view)
        expect(page.clicks[-1] == page.ents[ids[i]],"A click on %s" % pair[i])
    var thing := Node2D.new()
    thing.position = scene.people[pair[0]]+Vector2(0,-6)
    thing.set_meta("cell",Vector2i(1,3))
    scene.things.append(thing)
    link.point(scene,(thing.position-scene.view_corner())/scene.view)
    expect(page.item_click and page.clicks[-1] == Vector2i(1,3),"A click on what lies at his feet")
    scene.things.erase(thing)
    thing.free()
    for id in people: scene.people[id] = people[id]
    # A new game starts over at once, also when Cláudio is already at the starting point.
    page.me = Vector2i(16,3)
    page.unseen = []
    page.game = 2
    page.ents = {"bento":Vector2i(5,13),"fiscal":Vector2i(27,13),"tereza":Vector2i(17,15),
        "guri":Vector2i(4,13),"leitor":Vector2i(16,8),"lu":Vector2i(9,3)}
    page.dark = {"Q1":false,"Q2":false,"Q3":false,"Q4":false}
    page.rev += 1
    run.call(.1)
    expect(link.cell_at(scene,scene.hero) == page.me and not true in scene.sectors.dark,"New game")
    page.game = 3
    page.ents = {"bento":Vector2i(16,8),"fiscal":Vector2i(4,13),"tereza":Vector2i(9,3),
        "guri":Vector2i(27,13),"leitor":Vector2i(17,15),"lu":Vector2i(5,13)}
    page.rev += 1
    run.call(.04)
    expect(link.walking.is_empty(),"Nobody runs across the square when a game starts")
    for id in page.ents:
        expect(scene.people[link.IDS[id]].distance_to(link.middle(scene,page.ents[id])) < 130.,id+" starts in place")
    # One of them stays at home, and is back another night.
    var five: Dictionary = page.ents.duplicate()
    page.game = 31
    page.ents.erase("tereza")
    page.rev += 1
    run.call(.5)
    expect(not scene.actors["Dona Tereza"].visible and not link.homes.has("Dona Tereza"),"Nobody sees who stayed at home")
    expect(link.pins(scene).all(func(p): return p[0] != "tereza"),"Nor on the map")
    page.game = 32
    page.ents = five
    page.rev += 1
    run.call(1.)
    expect(scene.actors["Dona Tereza"].visible and scene.people["Dona Tereza"].distance_to(link.middle(scene,five.tereza)) < 130.,"She is back the next night")
    page.game = 3
    page.rev += 1
    run.call(.04)
    check_talk(scene,page,run)
    check_lead(scene,page,run)
    check_tale(scene,page,run)
    scene.queue_free()

# Whoever comes only for a tale: in the cell of the game, at his side to talk, gone with the tale.
func check_tale(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var bank = scene.bank
    root.size = Vector2i(1400,1000)
    for id in bank.TALE: expect(not bank.walkers[id].here,id+" only comes for a tale")
    page.me = Vector2i(16,14)
    page.guests = {"tipografo":{"x":17,"y":14,"name":"Printer","ghost":false},"catador":{"x":15,"y":13,"name":"Collector","ghost":false},
        "acendedor":{"x":4,"y":4,"name":"Lamplighter","ghost":true},"jornaleiro":{"x":16,"y":22,"name":"Newsman","ghost":true}}
    page.items = [{"x":17,"y":13,"art":"num_IX"},{"x":5,"y":9,"art":"ticket"},{"x":28,"y":4,"art":"silk_red"}]
    page.game += 1
    page.rev += 1
    run.call(.1)
    expect(scene.things.size() == 3,"Things on the ground")
    for i in 3: expect(scene.open_at(scene.things[i].position) and scene.things[i].position.distance_to(link.middle(scene,Vector2i(page.items[i].x,page.items[i].y))) < 130.,"A thing within reach")
    var names: Array = scene.art_index.names
    expect(names.size() > 100 and scene.art_sheet.get_size() == Vector2(scene.art_index.columns,ceilf(names.size()/scene.art_index.columns))*scene.art_index.cell,"The sheet of the things")
    # A strip of silk by a tree hangs on it, and is touched where it hangs.
    var tree: Vector2 = Vector2.INF
    for t in scene.trees:
        var cell: Vector2i = link.cell_at(scene,t.node.position)
        if link.spot(scene,cell).distance_to(t.node.position) < 60.:
            tree = t.node.position
            scene.lay([{"x":cell.x,"y":cell.y,"art":"silk_blue"},{"x":cell.x,"y":cell.y,"art":"comb"}])
            break
    expect(tree != Vector2.INF and scene.things[0].get_meta("lift") > 0. and scene.things[1].get_meta("lift") == 0.,"Silk on a tree")
    scene.lay(page.items)
    for id in page.guests:
        var w: Dictionary = bank.walkers[id]
        expect(w.here and w.shown == 1. and w.at.distance_to(link.middle(scene,Vector2i(page.guests[id].x,page.guests[id].y))) < 130.,id+" is in place")
        expect(link.name_of(id) == page.guests[id].name,"The name of "+id)
    for i in 900:
        scene._process(1./30.)
        for id in page.guests: expect(scene.open_at(bank.walkers[id].at),id+" crosses an obstacle")
    for id in ["tipografo","catador"]:
        page.talk = id
        run.call(4.)
        var gap: Vector2 = bank.walkers[id].at-scene.hero
        expect(scene.dialogue and scene.speaker == id and not bank.walkers[id].moving,id+" is talking")
        expect(absf(gap.x) <= 100. and absf(gap.y) < 30.,"%s talks from %s away" % [id,gap])
        page.talk = ""
        run.call(.5)
    link.place_hero(scene,link.spot(scene,Vector2i(16,3)))
    run.call(15.)
    for id in ["tipografo","catador"]: expect(bank.walkers[id].at.distance_to(link.middle(scene,link.attending[id])) < 170.,id+" goes back")
    page.items = page.items.slice(1)
    page.guests.erase("jornaleiro")
    page.rev += 1
    run.call(3.)
    expect(scene.things.size() == 2 and bank.walkers.jornaleiro.shown == 0.,"Found, and gone")
    # The rest of the cast, a few at a time; whoever also strolls by on other nights is not there twice.
    var cast: Array = bank.TALE.keys().slice(4)
    for i in range(0,cast.size(),4):
        page.guests = {}
        for j in 4:
            if i+j < cast.size():
                page.guests[cast[i+j]] = {"x":[17,5,27,16][j],"y":[14,12,13,22][j],"name":cast[i+j],"ghost":bank.TALE[cast[i+j]].get("ghost",false)}
        for w in bank.walkers.values():
            if not w.tale and not w.seat: w.merge({"here":true,"stay":100.},true)
        page.game += 1
        page.rev += 1
        run.call(6.)
        for id in page.guests:
            var w: Dictionary = bank.walkers[id]
            expect(w.here and w.shown == 1. and scene.open_at(w.at),id+" is in place")
            for o in bank.walkers.values(): expect(o == w or o.sheet != w.sheet or not o.here,id+" is there twice")
    page.guests = {}
    page.items = []
    page.game += 1
    page.rev += 1
    run.call(.1)
    expect(link.attending.is_empty() and not bank.walkers.catador.here,"The next game is without them")

# The nights of the cult and of the saucer.
# The nights of the campaigns: what stands about is where it should be, in nobody's way, and gone afterwards.
func check_scenes(scene: Node, page: Page, run: Callable):
    var scenes = scene.scenes
    var link = scene.link
    var night := func(omen):
        page.omen = omen
        page.game += 1
        page.rev += 1
        run.call(.2)
    var later := func(more: Dictionary, time: float):
        page.omen = page.omen.duplicate()
        page.omen.merge(more,true)
        page.rev += 1
        run.call(time)
    # The film on the wall of the Theatro covers the square, runs to its end, and is gone with the next game.
    var show = scene.screening
    expect(not show.visible and show.art.is_empty(),"No film on other nights")
    page.screening = {"kind":"film","crowd":["bento","tereza","lu","me"]}
    page.rev += 1
    run.call(1.)
    expect(show.visible and show.beam() == 0. and page.lively,"The street is dark at first")
    run.call(4.)
    expect(show.beam() == 1. and show.shows() == 1.,"The film runs")
    for id in ["Seu Bento back","Fiscal back","Dona Tereza back","Guri back","Leitor3","Lu3","away","depart"]:
        expect(scene.cast.bodies.has(id) and scene.cast.bodies[id][0][0][0] != null,"Drawn from behind: "+id)
    run.call(13.)
    expect(show.beam() == 0.,"The lamp goes out at the end")
    page.screening = {"kind":"blank","crowd":["bento"]}
    page.game += 1
    page.rev += 1
    run.call(.2)
    expect(show.blank() and show.clock < 1.,"Another ending begins anew")
    run.call(5.)
    expect(show.beam() == 1. and show.shows() == 0.,"Only the light")
    page.screening = null
    page.game += 1
    page.rev += 1
    run.call(.2)
    expect(not show.visible and not show.on(),"The square is back")
    var hero: Vector2 = scene.hero
    var me: Vector2i = page.me
    # Carmen's cards: the water turns red little by little, stays so in a saved night, and is clean in the next game.
    var red := func(): return scene.fountain_mat.get_shader_parameter("blood")
    night.call({"kind":"carmen","deep":0,"end":"","blood":false})
    expect(red.call() == 0.,"Clean water before the second card")
    later.call({"blood":true},1.)
    expect(red.call() > .1 and red.call() < .9 and scenes.stirring(),"The water is turning red")
    later.call({},3.)
    expect(red.call() == 1. and not scenes.stirring(),"The water is red")
    night.call({"kind":"carmen","deep":0,"end":"","blood":true})
    expect(red.call() == 1.,"A saved night is red at once")
    night.call(null)
    expect(red.call() == 0.,"Clean water in the next game")
    # And a statue says his name, only to whoever is there: the writer on his bench, or Dr. Brusque.
    for stone in [["simoes",Vector2i(5,22)],["brusque",Vector2i(23,4)]]:
        page.chatter = {"who":stone[0],"text":"Cláudio…"}
        page.me = stone[1]
        page.game += 1
        page.rev += 1
        run.call(.2)
        expect(link.remark(scene) == [stone[0],"Cláudio…"],"The statue speaks: %s" % stone[0])
        page.me = Vector2i(28,14)
        page.game += 1
        page.rev += 1
        run.call(.2)
        expect(link.remark(scene) != [stone[0],"Cláudio…"],"The statue is too far to be heard: %s" % stone[0])
    page.chatter = null
    page.me = me
    page.game += 1
    page.rev += 1
    run.call(.2)
    hero = scene.hero
    # Toads by the water, and no closer than they like.
    night.call({"kind":"toads","deep":1,"end":""})
    run.call(2.)
    var few: int = scenes.toads.filter(func(t): return t.show > 0.).size()
    later.call({"deep":5},2.)
    expect(scenes.toads.size() >= 10 and few >= 2 and scenes.toads.filter(func(t): return t.show > 0.).size() > few+3,"More toads as the charm grows: %d" % scenes.toads.size())
    # As he falls for her the lamps turn yellow and the fountain green, little by little; the pond keeps its water.
    var green := func(): return scene.fountain_mat.get_shader_parameter("slime")
    expect(green.call() == 0. and scene.strange.eerie == 0.,"An ordinary light before she has charmed anybody")
    later.call({"charm":.5},4.)
    var half: float = scene.strange.eerie
    expect(green.call() == .5 and half > .3 and half < .6 and scene.strange.gold == 1.,"Half charmed: %s %s" % [green.call(),half])
    later.call({"charm":1.},4.)
    expect(green.call() == 1. and scene.strange.eerie > half and scene.floor_mat.get_shader_parameter("starry") == 0.,"Yellow lamps, green fountain")
    # And at the end the two of them are at the Mercado, drinking.
    var cafe = scene.cafe
    expect(not cafe.visible and cafe.art.is_empty(),"No Mercado before the end")
    later.call({"end":"cafe"},.3)
    expect(cafe.visible and page.lively and cafe.picture.modulate.a < 1. and not cafe.sipping(),"The Mercado comes in")
    run.call(3.5)
    expect(cafe.sipping() and cafe.couple.visible and cafe.hearts.size() > 2,"They drink, among hearts")
    page.events.clear()
    run.call(11.)
    expect(page.events.count("away") == 1 and cafe.visible,"The last page is called once, with the Mercado behind it")
    var old: Vector2 = scene.view
    for size in [Vector2(412,915),Vector2(1280,720),Vector2(800,800)]:
        scene.view = size
        cafe.show_it()
        var k: float = cafe.picture.scale.x
        var seen := Rect2(cafe.picture.position+cafe.shot.couple.position*k,cafe.shot.couple.size*k)
        expect(Rect2(Vector2.ZERO,size).encloses(seen),"The couple is whole at %s: %s" % [size,seen])
        expect(cafe.picture.position.x <= 0. and cafe.picture.position.y <= 0. and (cafe.picture.position+cafe.shot.size*k+Vector2.ONE >= size),"The picture covers %s" % size)
    scene.view = old
    night.call({"kind":"toads","deep":1,"end":"","charm":0})
    expect(not cafe.visible and green.call() == 0. and scene.strange.eerie == 0.,"The next game knows nothing of it")
    later.call({"deep":5},2.)
    for t in scenes.toads: expect(scene.open_at(t.at) and scene.kind_at(t.at+t.way).b > .5,"A toad far from the water")
    # One leaps at Cláudio and is gone under the water at once: no frame of it back on the bank.
    var leaper: Dictionary = scenes.toads.filter(func(t): return t.show == 1.)[0]
    scene.hero = leaper.at-leaper.way.normalized()*40.
    var dived := false
    for i in 60:
        scenes.advance(1./30.)
        if leaper.leap < 0.: dived = true; break
    expect(dived and not leaper.node.visible and leaper.node.modulate.a == 0.,"A toad shows up on the bank again after its dive")
    scene.hero = hero
    # Yellow lamps, signs on open ground, the King to one side.
    night.call({"kind":"yellow","deep":3,"end":"","king":0})
    run.call(4.)
    expect(scene.strange.eerie > .5 and scene.strange.gold == 1. and not scenes.king.here(),"The King's lamps")
    for i in scenes.WEEDS.size(): expect(scene.kind_at(scenes.WEEDS[i]).b > .5,"Weed %d on dry land" % i)
    # He comes in as a ghost while most lamps burn, stays at the edge of the picture on open ground, and keeps away.
    var king = scenes.king
    var edge := func(): return absf(king.position.x-scene.camera.position.x)
    later.call({"king":1,"deep":1},6.)
    expect(king.here() and king.show_ == 1. and king.visible and not king.body.visible and king.side == -1.,"The ghost of the King")
    expect(edge.call() < scene.view.x*.5 and edge.call() > scene.view.x*.5-400. and scene.open_at(king.position) and king.position.x < scene.hero.x,"He stands at the edge: %s" % king.position)
    expect(scene.crown.z > .2 and scenes.left(king.position) < .8 and scenes.left(king.position+Vector2(1500,0)) > .99,"The light goes around him")
    var least := INF
    for i in 90:
        scene.walk(Vector2(-1,0),1./30.)
        scene._process(1./30.)
        least = minf(least,king.position.distance_to(scene.hero))
    expect(least > 150.,"He lets nobody come near: %d" % least)
    later.call({"deep":2},3.)
    expect(king.form == 1. and king.body.visible and not king.visible,"With half the lamps out he is solid")
    var out := false
    var back := false
    for i in 900:
        scene._process(1./30.)
        if edge.call() > scene.view.x*.5+40.: out = true
        elif out and edge.call() < scene.view.x*.5-60.: back = true
    expect(out and back,"He steps out of the picture and in again")
    later.call({"king":0},7.)
    expect(not king.here() and scene.crown.z == 0.,"He leaves")
    # Wherever Cláudio is there is a place for him, on the side with room.
    for at in [Vector2i(16,3),Vector2i(5,14),Vector2i(28,13),Vector2i(16,22),Vector2i(4,22),Vector2i(31,22),Vector2i(9,9),Vector2i(24,17)]:
        for way in [-1,1]:
            if at.x < 8 and way == 1 or at.x > 25 and way == -1: continue
            page.me = at
            night.call({"kind":"yellow","deep":0,"end":"","king":0})
            later.call({"king":way},5.)
            expect(king.here() and king.show_ > .9 and edge.call() < scene.view.x*.5+20.,"Nowhere to stand by %s, side %d" % [at,way])
            # Lost: he runs up, and only then it goes dark.
            page.omen = page.omen.duplicate()
            page.omen.merge({"king":0,"end":"king"},true)
            page.rev += 1
            var time := 0.
            while not king.caught() and time < 8.:
                scene._process(1./30.)
                time += 1./30.
            expect(time < 4.6 and time > 1.2 and king.position.distance_to(scene.hero) < 90.,"He gets him at %s, side %d: %.1f s, %d px" % [at,way,time,king.position.distance_to(scene.hero)])
            expect(not scenes.veil.visible or scenes.ended < .1,"The page is dark before he has him")
            run.call(1.)
            expect(scenes.veil.visible and scenes.ended > .8,"And he has come")
    # Lost while he was not about.
    page.me = me
    night.call({"kind":"yellow","deep":4,"end":"","king":0})
    later.call({"end":"king"},6.)
    expect(king.caught() and scenes.veil.visible,"He comes from nowhere as well")
    night.call({"kind":"yellow","deep":1,"end":"","king":0})
    expect(not king.here() and not scenes.veil.visible and scene.crown.z == 0.,"A new game is without him")
    scene.hero = hero
    # The table and the tent.
    page.guests = {"carmen":{"x":13,"y":9,"name":"Carmen","ghost":false}}
    night.call({"kind":"carmen","deep":1,"end":""})
    expect(scenes.props.size() == 1 and not scenes.veil.visible and scene.strange.eerie == 0.,"Her table")
    # On the lawn the game chose, with her beside it.
    page.guests = {"carmen":{"x":18,"y":7,"name":"Carmen","ghost":false}}
    night.call({"kind":"carmen","deep":1,"end":"","table":{"x":18,"y":6}})
    expect(scenes.props[0].at.distance_to(link.middle(scene,Vector2i(18,6))) < 1.,"Her table on the chosen lawn")
    expect(scene.bank.walkers.carmen.at.distance_to(scenes.props[0].at) < 90.,"She stands by her table")
    # The boitatá: whoever is accused changes where they stand, and it winds away until nothing is left.
    var snake = scenes.snake
    page.guests = {"vigia":{"x":page.me.x+1,"y":page.me.y,"name":"Honório","ghost":true}}
    night.call({"kind":"snake","who":""})
    expect(not snake.here() and scene.crown.z == 0.,"No snake before the accusation")
    var stood: Vector2 = scene.bank.walkers.vigia.at
    page.guests = {}
    page.events.clear()
    later.call({"who":"vigia"},.2)
    expect(snake.here() and snake.parts[0].at.distance_to(stood) < 4. and scenes.stirring(),"It rises where they stood")
    run.call(2.8)
    expect(scene.bank.walkers.vigia.shown == 0.,"And they are gone")
    expect(scene.crown.z > .5 and scene.told.ember == snake.SEA,"Its light takes the others away")
    expect(snake.parts[0].node.material == scene.snake_mat and snake.parts.filter(func(p): return p.show > .5).size() > 3,"It comes out little by little")
    var swings := {}
    var took := 3.
    while snake.here() and took < 14.:
        run.call(.1)
        took += .1
        if snake.here(): swings[signf(snake.parts[0].go.cross(snake.along(snake.gone)[1]))] = true
    expect(swings.has(1.) and swings.has(-1.),"It winds to both sides")
    expect(took < 11. and page.events.count("away") == 1,"It is gone after %.1f s" % took)
    expect(scene.crown.z == 0. and scene.told.ember == snake.AMBER,"And the lamps are back")
    later.call({},1.)
    expect(not snake.here(),"It does not come twice")
    night.call({"kind":"tent","deep":1,"end":"","tent":null})
    expect(scenes.props.is_empty(),"No tent yet")
    # Her ghost is wherever it is called, at once; somebody of flesh and blood walks.
    var walkers: Dictionary = scene.bank.walkers
    var before: Vector2i = page.me
    page.me = Vector2i(16,18)
    for ghost in [true,false]:
        page.guests = {"carmen":{"x":4,"y":6,"name":"Carmen","ghost":ghost}}
        night.call({"kind":"tent","deep":1,"end":"","tent":null})
        page.guests = {"carmen":{"x":16,"y":17,"name":"Carmen","ghost":ghost}}
        page.rev += 1
        run.call(.1)
        expect((walkers.carmen.at.distance_to(link.spot(scene,Vector2i(16,17))) < 120.) == ghost,"Called from afar, ghost: %s" % ghost)
    # The men in black are where the game has them, for whoever goes there to talk to them.
    for cell in [Vector2i(16,18),Vector2i(5,6)]:
        page.me = cell
        page.guests = {"preto":{"x":4,"y":6,"name":"A"},"preto2":{"x":5,"y":7,"name":"B"}}
        page.game += 1
        night.call({"kind":"saucer","deep":1,"end":""})
        page.guests = {"preto":{"x":16,"y":17,"name":"A"},"preto2":{"x":17,"y":17,"name":"B"}}
        page.rev += 1
        run.call(.1 if cell.x > 10 else 14.)
        for id in page.guests:
            var to: Vector2 = link.spot(scene,Vector2i(page.guests[id].x,page.guests[id].y))
            expect(walkers[id].at.distance_to(to) < 100.,"Not where the game has him: %s, seen from %s, %d away" % [id,cell,walkers[id].at.distance_to(to)])
    page.me = Vector2i(16,18)
    page.guests = {}
    page.game += 1
    page.rev += 1
    run.call(.1)
    # The ghost gives a red light that takes the others away; alive, in her tent, she gives none.
    var tent := {"kind":"tent","deep":1,"end":"","tent":{"x":18,"y":17}}
    page.guests = {"carmen":{"x":16,"y":17,"name":"Carmen","ghost":true}}
    night.call(tent)
    run.call(3.)
    expect(scenes.burning() > .9 and scene.crown.z > .7 and scene.told.ember == scenes.ROSE and not scenes.embers.is_empty(),"Her ghost has a light of its own")
    expect(scene.actors["carmen"].material == scene.carmen_mat,"And her own colours")
    page.guests = {"cavendish":{"x":16,"y":17,"name":"Lady","ghost":true,"walks":true},"casanova":{"x":13,"y":9,"name":"Casanova","ghost":true,"walks":true}}
    night.call({"kind":"valentine","deep":0,"end":""})
    expect(scene.actors["cavendish"].material == scene.lady_mat and scene.actors["casanova"].material == scene.gent_mat,"Valentine's ghosts let the light through")
    expect(scene.valentine.SHINE.keys().all(func(id): return scene.bank.walkers.has(id)),"And each has a light")
    # Where the lamps go out candles are lit, one after the other, and with the lamps they are gone.
    var v = scene.valentine
    expect(v.candles.size() == scene.lamps.size() and v.candles.values().all(func(c): return c.lit == 0. or scene.sectors.dark.has(true)),"A set of candles for each lamp")
    var lamps_on: Dictionary = page.dark.duplicate()
    page.dark = {"Q1":true,"Q2":false,"Q3":false,"Q4":false}
    page.rev += 1
    run.call(8.)
    for lamp in scene.lamps:
        var fire: Vector4 = v.burning(lamp)
        expect(v.candles[lamp].lit == float(scene.sectors.dark[lamp.sector]) and fire.w > .3,"Light everywhere: %s" % fire)
    page.dark = lamps_on
    # A line walks a cell at a time, without a stop at each.
    page.guests.casanova.x = 14
    page.rev += 1
    run.call(1.)
    expect(scene.bank.walkers.casanova.errand and scene.bank.walkers.casanova.moving,"He walks on")
    page.guests.casanova.x = 13
    # Christopher dances around the Lady while the scene is read, and a little after; then he trots back.
    night.call({"kind":"valentine","deep":0,"end":"","show":"dance"})
    var sides := {}
    for i in 40:
        run.call(.25)
        var off: Vector2 = scene.ze.pup-scene.bank.walkers.cavendish.at
        if off.length() < 90.: sides[Vector2(signf(off.x),signf(off.y))] = true
    expect(scene.ze.dances() and sides.size() >= 3,"He goes around her: %s" % [sides.keys()])
    night.call({"kind":"valentine","deep":0,"end":""})
    expect(scene.ze.dances(),"One more round")
    run.call(14.)
    expect(not scene.ze.dances() and scene.ze.pup == Vector2.INF,"And back to the player")
    # The two friends laugh, and nobody dances to it.
    night.call({"kind":"valentine","deep":0,"end":"","show":"laugh"})
    expect(scene.valentine.laughing() and not scene.valentine.winds() and not scene.ze.dances(),"They laugh")
    # Those who were left behind hang their heads, regulars and guests alike, and raise them again.
    night.call({"kind":"valentine","deep":0,"end":"","sad":["bento","cavendish"]})
    run.call(3.)
    for who in ["Seu Bento","cavendish"]: expect(scene.actors[who].get_meta("bow",0.) == 1.,"Bent: "+who)
    expect(scene.actors["Fiscal"].get_meta("bow",0.) == 0.,"And nobody else")
    var Bow = preload("res://bow.gd")
    expect(Bow.bent(0.,1.) == Vector2.ZERO and Bow.bent(1.,1.).x > .1 and Bow.bent(1.,1.).y > .05 and Bow.bent(1.,0.) == Vector2.ZERO,"The head comes forward and down, the feet stay")
    night.call({"kind":"valentine","deep":0,"end":""})
    run.call(3.)
    expect(scene.actors["Seu Bento"].get_meta("bow",0.) == 0. and v.bows.is_empty(),"Upright again")
    # The lost night: with everybody gone the view goes to the man on the bench, and nobody else is there.
    night.call({"kind":"valentine","deep":4,"end":"empty","show":"alone"})
    run.call(5.)
    var bench: Vector2 = scene.bank.walkers[scene.bank.SITTER].at
    expect(Rect2(scene.view_corner(),scene.view).grow(-60.).has_point(bench) and scene.actors[scene.bank.SITTER].visible,"Seu Ariosto in the picture")
    for who in [scene.HERO,scene.DOG,"Lu"]: expect(scene.actors[who].modulate.a == 0.,"Gone home: "+who)
    night.call({"kind":"valentine","deep":0,"end":""})
    run.call(1.)
    expect(scene.actors[scene.HERO].modulate.a == 1. and scene.view_corner() == v.watch(scene.view_corner()),"Another night, and he is back")
    # Niri goes to and fro at the feet of Casanova, before and behind him, and is gone.
    var niri: Dictionary = scene.bank.walkers.gato
    night.call({"kind":"valentine","deep":0,"end":"","show":"niri"})
    sides = {}
    for i in 40:
        run.call(.25)
        var off: Vector2 = niri.at-scene.bank.walkers.casanova.at
        if absf(off.x) > 30.: sides[signf(off.x)] = true
        expect(niri.here and niri.moving and off.length() < 110.,"At his feet: %s" % off)
    expect(sides.size() == 2 and not scene.ze.dances(),"To and fro")
    night.call({"kind":"valentine","deep":0,"end":""})
    run.call(7.)
    expect(not niri.here,"And gone")
    # Leaving before the two friends laugh must not carry the bows into the next case.
    night.call({"kind":"valentine","deep":0,"end":"","sad":["bento","cavendish"]})
    run.call(3.)
    night.call(null)
    for who in ["Seu Bento","cavendish"]: expect(scene.actors[who].get_meta("bow",0.) == 0.,"Still bent in the next case: "+who)
    page.guests = {"carmen":{"x":16,"y":17,"name":"Carmen","ghost":false}}
    page.rev += 1
    run.call(3.)
    expect(scenes.burning() == 0. and scene.crown.z == 0. and scene.told.ember == scenes.AMBER,"Alive, she has no such light")
    expect(scene.actors["carmen"].material == scene.bank_mat,"Of flesh and blood")
    # From afar, she is alive at her tent at once.
    page.guests = {"carmen":{"x":4,"y":6,"name":"Carmen","ghost":true}}
    night.call(tent)
    page.guests = {"carmen":{"x":16,"y":17,"name":"Carmen","ghost":false}}
    page.rev += 1
    run.call(.1)
    expect(walkers.carmen.at.distance_to(link.spot(scene,Vector2i(16,17))) < 120.,"Alive at her tent")
    page.guests = {"carmen":{"x":16,"y":17,"name":"Carmen","ghost":true}}
    night.call(tent)
    run.call(2.)
    night.call(null)
    expect(scene.crown.z == 0. and scene.told.ember == scenes.AMBER,"The next game is without her light")
    page.me = before
    page.guests = {}
    night.call({"kind":"tent","deep":1,"end":"","tent":null})
    later.call({"tent":{"x":5,"y":9}},2.)
    later.call({"tent":{"x":28,"y":19}},2.)
    expect(scenes.props.filter(func(p): return p.show > 0.).size() == 1,"One tent at a time")
    page.guests = {}
    # Four hatches, on ground where somebody can come out.
    night.call({"kind":"mafia","deep":1,"end":"","hatches":[{"x":7,"y":4,"open":true},{"x":31,"y":5,"open":false},{"x":20,"y":13,"open":false},{"x":2,"y":21,"open":false}]})
    for p in scenes.props: expect(scene.open_at(link.spot(scene,link.cell_at(scene,p.at))) and p.at.distance_to(link.spot(scene,link.cell_at(scene,p.at))) < 90.,"A hatch under something: %s" % link.cell_at(scene,p.at))
    expect(scenes.props.size() == 4,"Four hatches")
    # In plain sight, with room for the lid: no lamp over them, no crown or bush in front, no bench or lawn under them.
    var rows := Image.load_from_file("res://world/dusk-depth.png")
    for p in scenes.props:
        for dx in [-60,-30,0,30,60]:
            for dy in [-30,0,30]: expect(scene.kind_at(p.at+Vector2(dx,dy)).g > .5,"A hatch off the pavement: %s" % p.at)
            for dy in [-80,-40,0,30]:
                var spot: Vector2 = p.at+Vector2(dx,dy)
                var row := rows.get_pixelv(Vector2i(spot*.5))
                expect(row.r8 == 0 and row.g8 == 0,"A hatch behind a bush: %s" % p.at)
                for t in scene.trees: expect(((spot-t.center)/t.half).length() > 1.,"A hatch behind a tree: %s" % p.at)
        for l in scene.lamps: expect(absf(l.position.x-p.at.x) > 70. or p.at.y+30. < l.position.y-l.height or p.at.y-80. > l.position.y,"A hatch under a lamp: %s" % p.at)
    # The intern: he carries his box, drops it when he sees the player, stamps, and is himself in a conversation.
    var lad = scene.intern
    var him: Dictionary = scene.bank.walkers.estagiario
    var left_at: Vector2i = page.me
    page.me = Vector2i(20,14)
    page.guests = {"estagiario":{"x":20,"y":13,"name":"Intern","asked":0}}
    night.call(null)
    expect(lad.part == "carry" and him.act.row == 1 and him.act.box == null,"The intern has his box in his arms")
    var parts := []
    for i in 50:
        run.call(.1)
        if parts.is_empty() or parts[-1] != lad.part: parts.append(lad.part)
    expect(parts == ["carry","jump","stamp","calm"],"He is startled, stamps and calms down: %s" % [parts])
    expect(him.act.box != null and him.act.frame == 0,"His box stays on the ground")
    var rests: Vector2 = him.at
    page.talk = "estagiario"
    run.call(1.)
    expect(lad.part == "calm" and him.act.frame < 8,"He talks like anybody")
    page.guests.estagiario.asked = 1
    page.rev += 1
    run.call(.3)
    expect(lad.part == "stamp" and him.act.frame >= 16,"A question makes him stamp")
    run.call(1.5)
    expect(lad.part == "calm" and him.at == rests,"And then he answers")
    page.talk = ""
    # O Notarial beside him: not a stamp.
    page.guests.notarial = {"x":19,"y":13,"name":"O Notarial"}
    page.rev += 1
    run.call(.3)
    page.talk = "estagiario"
    page.guests.estagiario.asked = 2
    page.rev += 1
    run.call(.5)
    expect(lad.part == "calm","He does not stamp before the boss")
    page.talk = ""
    # The henchman: the box is taken up at once.
    page.guests.erase("notarial")
    page.guests.capanga = {"x":19,"y":13,"name":"Henchman"}
    page.rev += 1
    run.call(1.5)
    expect(lad.part == "carry" and not him.led,"He picks the box up beside the henchman")
    # Left alone, he may be startled again.
    page.guests.erase("capanga")
    page.me = Vector2i(17,21)
    page.rev += 1
    run.call(5.)
    expect(lad.part == "carry" and lad.wary,"Alone, he goes on with his box")
    page.guests = {}
    page.me = left_at
    night.call(null)
    expect(lad.part == "" and not him.led,"The next night is without him")
    # The cat: every place of hers is in plain sight; her eyes shine only in the dark; she eats once.
    var puss: Dictionary = scene.bank.walkers.gato
    for spot in [[7,4],[31,5],[13,15],[28,13],[1,21],[16,6]]:
        page.guests = {"gato":{"x":spot[0],"y":spot[1],"name":"Cat","fed":false}}
        night.call(null)
        expect(puss.here and scene.kind_at(puss.at).g > .5,"The cat off the pavement: %s" % [spot])
        for l in scene.lamps: expect(absf(l.position.x-puss.at.x) > 24. or puss.at.y < l.position.y-l.height or puss.at.y-40. > l.position.y or l.position.y < puss.at.y,"The cat behind a lamp: %s" % [spot])
        for t in scene.trees: expect(((puss.at-Vector2(0,20)-t.center)/t.half).length() > 1.,"The cat behind a tree: %s" % [spot])
        for dx in [-16,0,16]:
            var under := rows.get_pixelv(Vector2i((puss.at+Vector2(dx,-20))*.5))
            expect(under.r8 == 0 and under.g8 == 0,"The cat behind a bush: %s" % [spot])
    expect(not link.pins(scene).any(func(p): return p[0] == "Cat"),"The map does not give her away")
    expect(scene.cat.shining().is_empty() and scene.cat.dark() < .1,"Her eyes do not shine under the lamps")
    var lit: Dictionary = page.dark
    page.dark = {"Q1":true,"Q2":true,"Q3":true,"Q4":false}
    page.rev += 1
    run.call(6.)
    expect(scene.cat.dark() > .5,"They do where the lamps are out")
    # Sitting she shows both, and one, from the side, on her way and in the air: always over her own head.
    var still: Dictionary = puss.act
    expect(scene.cat.shining().size() == 2,"Her eyes are not lit while she sits")
    for side in [-1.,1.]:
        for row in [1,2]:
            for i in [8,4][row-1]:
                puss.act = {"row":row,"frame":i,"side":side,"up":20.*(row-1)}
                var lit_eyes: Array = scene.cat.shining()
                expect(lit_eyes.size() == 1 and lit_eyes[0].x*side > 0. and lit_eyes[0].y < 0. and lit_eyes[0].y > -70.,"Her eye is not lit: row %d, %d, %s" % [row,i,lit_eyes])
    puss.act = still
    page.guests.gato.fed = true
    page.rev += 1
    run.call(1.)
    expect(puss.act.frame == scene.cat.EAT,"She eats")
    run.call(6.)
    expect(puss.act.frame != scene.cat.EAT,"And then she is done")
    page.dark = lit
    page.guests = {}
    night.call(null)
    # The datacenter: mushrooms on the lawns and on the trunks, then threads and machines on the island.
    var bank = scene.bank
    var bento: Vector2 = scene.people["Seu Bento"]
    var by := Vector2i(link.cell_at(scene,bento))
    page.me = by+Vector2i(1,1)
    page.ents.lu = by+Vector2i(-1,1)
    page.rev += 1
    page.guests = {"osiris":{"x":by.x+2,"y":by.y,"name":"Seu Osíris"},"hensen":{"x":by.x+2,"y":by.y+1,"name":"Hensen Juan"}}
    var base := {"kind":"migo","deep":0,"grow":1,"end":"","jars":[],"dear":"","smitten":false,"flight":null,"swarm":false,"haunted":false}
    night.call(base)
    run.call(4.)
    var shown := func(what: String) -> int: return scenes.props.filter(func(p): return p.has(what) and p.show > .5).size()
    expect(scenes.shroom_spots.size() == scenes.MOST and shown.call("shroom") > 6 and shown.call("shelf") > 6,"Mushrooms: %d, on trunks: %d" % [shown.call("shroom"),shown.call("shelf")])
    expect(shown.call("after") == 0 and scenes.flyers.is_empty(),"Nothing on the island yet")
    expect(bank.moods.hensen == 0,"He has not seen her")
    for rack in scenes.RACKS: expect(scenes.island(rack[1]) and scene.kind_at(rack[1]).r > .5 and scene.kind_at(rack[1]).g < .5,"A machine off the lawn of the island: %s" % rack[1])
    expect(scenes.island(scenes.HEART) and scene.open_at(link.spot(scene,Vector2i(32,10))) and scenes.island(link.spot(scene,Vector2i(32,10))),"The cell of the island is on it")
    # The two painted ends: the jars wait for the machines to have written; the jacket comes at once, and off he flies.
    var finale = scene.finale
    expect(not finale.visible and finale.art.is_empty(),"No last scene before the end")
    page.events.clear()
    later.call({"end":"jacket","says":"Next adventure!"},2.)
    expect(finale.visible and finale.says == "Next adventure!" and finale.picture.texture == finale.piece("finale/jacket_"+("tall" if finale.tall() else "wide")),"She gives him the jacket")
    run.call(4.)
    expect(finale.picture.texture == finale.piece("finale/wave_"+("tall" if finale.tall() else "wide")) and scene.moving,"He is in the air")
    run.call(8.)
    expect(page.events.count("away") == 1,"The last page is called once")
    page.events.clear()
    night.call(base.merged({"end":"grid"},true))
    run.call(5.)
    expect(finale.on() and not finale.visible and scenes.veil.visible,"The machines write first")
    run.call(5.)
    expect(finale.visible and finale.along() > 0. and finale.along() < 1.,"The three come along")
    run.call(12.)
    expect(finale.along() == 1. and page.events.count("away") == 1,"And stay behind the last page")
    night.call(base)
    expect(not finale.visible and not finale.on(),"The next game knows nothing of it")
    run.call(4.)
    # All the lamps wink once, together, while the page says so.
    later.call({"wink":true},1.1)
    for q in 4: expect(scene.sectors.power(q) < .2,"The lamps of sector %d stay open: %.2f" % [q,scene.sectors.power(q)])
    expect(scene.sectors.outage().x > .7 and scene.moving,"The ground dims with the lamps")
    run.call(2.)
    for q in 4: expect(scene.sectors.power(q) > .25 and scene.sectors.lid < 0.,"The lamps come back in sector %d" % q)
    later.call({"wink":false},.2)
    expect(scene.sectors.lid < 0.,"And only once")
    later.call({"smitten":true},.5)
    expect(bank.moods.hensen == 1,"And now he has")
    # He is carried off in sight, by the shoulders, and out of the picture.
    page.events.clear()
    page.guests = {"osiris":page.guests.osiris}
    later.call({"flight":{"n":1,"who":"hensen","back":false},"deep":1,"haunted":true},1.)
    var body: Node2D = scene.actors["hensen"]
    expect(scenes.held.has("hensen") and body.visible and body.modulate.a == 1. and page.events.has("migo"),"They have come for him")
    var low := body.position.y
    run.call(2.6)
    expect(body.visible and body.position.y < low-150.,"Up he goes: %d" % (low-body.position.y))
    run.call(1.6)
    expect(not body.visible and scenes.held.is_empty(),"And out of sight")
    # He comes back pink, set down by one of them, and goes after Lu.
    page.guests["rosa"] = {"x":by.x-1,"y":by.y,"name":"Hensen Juan"}
    later.call({"flight":{"n":2,"who":"rosa","back":true},"dear":"lu","deep":2,"grow":4},.8)
    expect(not scene.actors["rosa"].visible,"Not on the ground yet")
    run.call(4.)
    var rosa: Dictionary = bank.walkers.rosa
    expect(scene.actors["rosa"].visible and rosa.led,"Hensen Juan is back")
    run.call(9.)
    var lu: Vector2 = scene.people["Lu"]
    expect(((rosa.at-lu)*Vector2(1,1.3)).length() < 100. and bank.moods.rosa == 1 and scenes.hearts.size() > 0,"By her side, with flowers: %d" % rosa.at.distance_to(lu))
    page.ents.lu.x += 2
    page.rev += 1
    var flowers := false
    var fast := 0.
    for i in 40:
        var from: Vector2 = scene.people["Lu"]
        run.call(.1)
        fast = maxf(fast,((scene.people["Lu"]-from)*bank.GROUND).length()/.1)
        if scenes.suit.still == 0.: flowers = flowers or bank.moods.rosa == 1
    expect(not flowers and fast < 150.,"No flowers while she walks, and she does not race: %d" % fast)
    run.call(8.)
    expect(((rosa.at-scene.people["Lu"])*Vector2(1,1.3)).length() < 100.,"He has followed her")
    # A neighbour: taken, away, and back in green.
    later.call({"flight":{"n":3,"who":"bento","back":false}},5.5)
    page.unseen = ["bento"]
    later.call({},.5)
    expect(not scenes.jars.has("Seu Bento") and scene.actors["Seu Bento"].modulate.a == 0.,"Seu Bento is gone")
    page.unseen = []
    page.ents.bento.x = by.x+1
    later.call({"flight":{"n":4,"who":"bento","back":true},"jars":["bento"],"deep":4,"grow":8},.6)
    expect(not scene.actors["Seu Bento"].visible,"In the air, in a jar")
    run.call(5.)
    expect(scenes.jars.has("Seu Bento") and scene.actors["Seu Bento"].visible and scenes.threads.size() == 1,"And down, joined to the island")
    expect(shown.call("web") > 20,"Threads on the grass: %d" % shown.call("web"))
    later.call({"flight":{"n":5,"who":"me","back":false}},2.)
    expect(scenes.flyers.any(func(f): return f.mode == "look"),"One has a look at whoever plays")
    later.call({"deep":7,"swarm":true},6.)
    expect(shown.call("after") == scenes.RACKS.size() and scenes.flyers.size() > 2,"Every machine, and all of them in the air")
    # The page hears who stands on the island.
    page.events.clear()
    link.place_hero(scene,scenes.HEART+Vector2(-120,34))
    run.call(.3)
    expect(page.events.has("isle:1"),"On the island")
    link.place_hero(scene,link.spot(scene,by))
    run.call(.3)
    expect(page.events.has("isle:0"),"And off it")
    later.call({"end":"calm","swarm":false},5.)
    expect(scenes.jars.is_empty() and shown.call("after") == 0,"Everybody is out again")
    page.guests = {}
    page.ents.lu = Vector2i(17,21)
    base.merge({"deep":4,"jars":["bento"],"flight":{"n":4,"who":"bento","back":true}},true)
    night.call(base)
    expect(scenes.jars.size() == 1 and scenes.flyers.is_empty() and scenes.held.is_empty(),"A saved game finds him in it")
    # Somebody to talk to: the page hears who is close, and nobody walks off meanwhile.
    var w: Dictionary = scene.bank.walkers["Mãe Noemia"]
    w.merge({"here":true,"stay":60.},true)
    page.events = []
    link.place_hero(scene,scene.standing(Vector2(-22,-11.5)))
    w.at = scene.hero+Vector2(70,0)
    run.call(.5)
    expect(page.events.has("near:Mãe Noemia"),"Mãe Noemia is close")
    # A passer-by and an apparition may both be close enough to talk.
    link.haunted = "Atriz"
    var actress: Dictionary = scene.bank.walkers[link.haunted]
    var old_at = actress.at
    actress.at = scene.hero+Vector2(-70,0)
    link.point(scene,(w.at+Vector2(0,-48)-scene.view_corner())/scene.view)
    expect(page.events[-1] == "speak:visitor","Clicking the passer-by while a ghost is near")
    link.point(scene,(actress.at+Vector2(0,-48)-scene.view_corner())/scene.view)
    expect(page.events[-1] == "speak:ghost","Clicking the ghost while a passer-by is near")
    link.haunted = ""
    actress.at = old_at
    page.talk = "noemia"
    run.call(1.)
    expect(scene.dialogue and scene.speaker == "Mãe Noemia" and not w.moving,"She stops to talk")
    page.talk = ""
    w.here = false
    run.call(1.)
    expect(page.events.has("near:"),"And she is gone")
    # The Doceira has time for a talk only on the walk.
    w = scene.bank.walkers.Doceira
    w.merge({"here":true,"stay":60.},true)
    for walking in [false,true]:
        page.events = []
        page.stroll = walking
        scene.bank.free = walking
        w.at = scene.hero+Vector2(70,0)
        link.haunt(scene)
        expect(page.events.has("near:Doceira") == walking,"The Doceira stops to talk, walking: %s" % walking)
    page.stroll = false
    scene.bank.free = false
    w.here = false
    link.haunt(scene)
    night.call(null)
    run.call(4.)
    expect(scenes.props.is_empty() and scenes.jars.is_empty() and scene.strange.eerie == 0. and not scene.bank.walkers.rosa.led,"An ordinary night again")
    page.me = me
    scene.hero = hero

func check_strange(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var strange = scene.strange
    var water := 0
    for arm in strange.ARMS:
        var splash := Rect2(arm[0]+strange.SPLASH.position*arm[1],strange.SPLASH.size*arm[1])
        var wet: bool = strange.BASIN.encloses(splash)
        if not wet: wet = range(24).all(func(i): return scene.kind_at(splash.get_center()+Vector2.from_angle(i*TAU/24)*splash.size*.5).b > .5)
        water += int(wet)
    expect(water == strange.ARMS.size(),"An arm out of dry land")
    expect(scene.open_at(strange.DISC) and strange.deep.is_empty() and strange.eerie == 0.,"An ordinary night")
    var crossing := func() -> bool: return Array(link.paths.get_point_path(link.tile(strange.DISC+Vector2(-300,0)),link.tile(strange.DISC+Vector2(300,0)))).any(func(p): return strange.in_the_way(p))
    # The saucer is in the way, from every side, and can be walked up to.
    page.me = Vector2i(16,8)
    page.omen = {"kind":"saucer","deep":0,"end":""}
    page.game += 1
    page.rev += 1
    run.call(.2)
    expect(strange.disc.visible and not scene.open_at(strange.DISC) and not crossing.call(),"The saucer lies on the lawn")
    var by := false
    for dx in [-1,0,1]: for dy in [-1,0,1]:
        var at: Vector2 = link.spot(scene,Vector2i(23+dx,17+dy))
        expect(scene.open_at(at),"A free spot by the saucer")
        by = by or absf(at.x-strange.DISC.x) < 260. and absf(at.y-strange.DISC.y) < 130.
    expect(by,"The cell of the saucer is beside it")
    # It leaves: from beside it and from every side of the square the view glides to it before it rises,
    # and the page hears of it once, when it is out of the picture.
    for cell in [Vector2i(22,17),Vector2i(5,14),Vector2i(16,4),Vector2i(16,15),Vector2i(16,22),Vector2i(4,22),Vector2i(31,22),Vector2i(31,4)]:
        page.me = cell
        page.omen = {"kind":"saucer","deep":1,"end":""}
        page.game += 1
        page.rev += 1
        run.call(.5)
        page.events.clear()
        page.omen = {"kind":"saucer","deep":1,"end":"leave"}
        page.rev += 1
        var last: Vector2 = scene.camera.position
        var speed := 0.
        var jerk := 0.
        var time := 0.
        while not page.events.has("away") and time < 12.:
            scene._process(1./60)
            time += 1./60
            var now: float = scene.camera.position.distance_to(last)
            jerk = maxf(jerk,absf(now-speed))
            speed = now
            last = scene.camera.position
            if strange.height() > 0. and strange.turn == 1.: expect(Rect2(last-scene.view*.5,scene.view).has_point(strange.DISC),"It rises unseen")
            expect(scene.moving or page.events.has("away"),"Fewer frames while it leaves")
        expect(strange.height() > 600.,"The page hears of it before it has left, from %s" % cell)
        print("Take-off from %s, %d px: %.1f s, view changes pace by %.1f px a frame at most" % [cell,scene.hero.distance_to(strange.DISC),time,jerk])
        expect(link.remark(scene).is_empty(),"Words with nobody in the picture")
        expect(time > 4. and time < 10. and jerk < 6.,"The view does not glide to the saucer")
        run.call(1.)
        expect(page.events.count("away") == 1 and scene.camera.position == last,"The view rests on the furrow")
    # The first two nights end with it still there: it falls back, it calls, or it is covered.
    for end in strange.STAYS: for cell in [Vector2i(22,17),Vector2i(5,14)]:
        page.me = cell
        page.omen = {"kind":"saucer","deep":1,"end":""}
        page.game += 1
        page.rev += 1
        run.call(.5)
        page.events.clear()
        page.omen = {"kind":"saucer","deep":1,"end":end}
        page.guests = {"gato":{"x":22,"y":16,"name":"Cat"},"preto":{"x":24,"y":17,"name":"A"},"preto2":{"x":25,"y":17,"name":"B"}}
        page.rev += 1
        var time := 0.
        var top := 0.
        while not page.events.has("away") and time < 14.:
            scene._process(1./60)
            time += 1./60
            top = maxf(top,strange.height())
        expect(page.events.count("away") == 1 and time < 13.,"It never ends: %s" % end)
        for id in strange.MARKS:
            var mark: Vector2 = strange.DISC+strange.MARKS[id]
            expect(scene.open_at(mark) and scene.bank.walkers[id].here and scene.bank.walkers[id].at.distance_to(mark) < 40.,"Not by the saucer: %s" % id)
            expect(Rect2(scene.camera.position-scene.view*.5,scene.view).has_point(mark),"Out of the picture: %s" % id)
        expect(strange.height() == 0. and strange.disc.visible and (top > 30. and top < 60. if end == "hop" else top == 0.),"It should stay on the lawn: %s" % end)
        run.call(1.)
        expect(page.events.count("away") == 1,"Told twice: %s" % end)
        page.guests = {}
    # The night is lost: it leaves without its pilot, who runs up a free way, jumps, and stays behind.
    for cell in [Vector2i(22,17),Vector2i(5,14),Vector2i(16,22)]:
        page.me = cell
        page.omen = {"kind":"saucer","deep":4,"end":""}
        page.game += 1
        page.rev += 1
        run.call(.5)
        page.events.clear()
        page.omen = {"kind":"saucer","deep":4,"end":"without"}
        page.rev += 1
        var time := 0.
        var under := INF
        var came := false
        var last: Vector2 = scene.camera.position
        var speed := 0.
        var jerk := 0.
        while not page.events.has("away") and time < 24.:
            scene._process(1./60)
            time += 1./60
            var now: float = scene.camera.position.distance_to(last)
            jerk = maxf(jerk,absf(now-speed))
            speed = now
            last = scene.camera.position
            if strange.pilot.visible:
                came = true
                expect(scene.open_at(strange.pilot.position),"The pilot runs through something")
                expect(Rect2(last-scene.view*.5,scene.view).has_point(strange.pilot.position) or strange.lift < strange.LATE+strange.lane.time,"The pilot is out of the picture")
                under = minf(under,strange.pilot.position.distance_to(strange.DISC))
        print("Left behind, from %s: %.1f s, he runs %d px, view changes pace by %.1f px a frame at most" % [cell,time,strange.lane.from.distance_to(strange.lane.to),jerk])
        expect(came and under < 190. and strange.height() > 600. and strange.lane.from.distance_to(strange.lane.to) > 240.,"He does not come running")
        expect(time > 10. and time < 20. and jerk < 6. and page.events.count("away") == 1,"The scene of the one left behind")
    # The third night: the pilot by the saucer in plain sight, with his mate; he comes along, and he and the cat go to the saucer.
    var flier: Dictionary = scene.bank.walkers.piloto
    var cat: Dictionary = scene.bank.walkers.gato
    page.me = Vector2i(21,16)
    page.omen = {"kind":"saucer","deep":0,"end":""}
    page.guests = {"gato":{"x":18,"y":15,"name":"Cat","fed":true},"piloto":{"x":25,"y":17,"name":"Pilot"},"flavio":{"x":28,"y":13,"name":"F"},"rimadora":{"x":31,"y":5,"name":"J"},"ramiro":{"x":7,"y":4,"name":"R"}}
    page.game += 1
    page.rev += 1
    var poses := {}
    for i in 300:
        scene._process(1./30)
        poses[flier.act.frame] = true
        expect(flier.act.row == 3,"He stands with his mate")
    for id in page.guests: expect(scene.bank.walkers[id].here and scene.bank.walkers[id].shown > .9,"Not there on the third night: %s" % id)
    expect(poses.size() >= 4 and scene.open_at(flier.at) and absf(flier.at.x-strange.DISC.x) > 100. and flier.at.y > strange.DISC.y-30.,"The pilot is hidden by the saucer")
    page.guests.piloto = {"x":19,"y":16,"name":"Pilot"}
    page.rev += 1
    var going := false
    for i in 300:
        scene._process(1./30)
        going = going or flier.moving
    expect(going and flier.at.distance_to(link.middle(scene,Vector2i(19,16))) < 130.,"He walks to where he is wanted")
    # The cat walks there herself, tail in the air, with the pilot behind.
    page.guests.gato = {"x":22,"y":16,"name":"Cat","fed":true}
    page.guests.piloto = {"x":25,"y":17,"name":"Pilot"}
    page.rev += 1
    var steps := {}
    var jump := 0.
    var ahead := 0
    for i in 1260: # the pilot waits for the cat first
        var was: Vector2 = cat.at
        scene._process(1./60)
        jump = maxf(jump,cat.at.distance_to(was))
        if cat.moving: steps[cat.act.frame] = cat.act.row
        if cat.moving and flier.moving and flier.at.distance_to(strange.DISC) < cat.at.distance_to(strange.DISC)+100.: ahead += 1
    expect(steps.size() == 8 and steps.values().all(func(row): return row == 1) and jump < 5.,"The cat does not walk: %s, %.1f px" % [steps,jump])
    expect(ahead == 0 and flier.at.distance_to(link.middle(scene,Vector2i(25,17))) < 130.,"The pilot goes before the cat: %d" % ahead)
    expect(cat.at.distance_to(link.middle(scene,Vector2i(22,16))) < 130. and cat.shown > .9 and not cat.moving and cat.act.row == 0,"The cat is not by the hatch")
    page.omen = {"kind":"saucer","deep":0,"end":"leave"}
    page.events.clear()
    page.rev += 1
    var leapt := {}
    var took := 0.
    while not page.events.has("away") and took < 25.:
        scene._process(1./60)
        took += 1./60
        for id in ["gato","piloto"]: if scene.bank.walkers[id].act.get("up",0.) > 60.: leapt[id] = true
        if strange.height() > 0.: expect(cat.veil == 0. and flier.veil == 0.,"It leaves without them")
    print("All aboard and away in %.1f s" % took)
    expect(leapt.size() == 2 and took > 7. and took < 22.,"They do not go aboard: %s" % leapt)
    page.omen = {"kind":"saucer","deep":0,"end":""}
    page.game += 1
    page.rev += 1
    run.call(1.)
    expect(cat.veil == 1. and flier.veil == 1. and not cat.led and cat.shown > .9,"Nobody comes back for the next night")
    page.guests = {}
    # The cult: green lamps, people of the water only in the dark, and never close to him for long.
    page.omen = {"kind":"cult","deep":0,"end":""}
    page.me = Vector2i(5,14)
    page.game += 1
    page.rev += 1
    run.call(5.)
    expect(scene.open_at(strange.DISC) and not strange.disc.visible,"No saucer tonight")
    expect(strange.eerie > .5 and strange.deep.is_empty(),"Green lamps, nobody in the light")
    page.dark = {"Q1":false,"Q2":true,"Q3":false,"Q4":false}
    page.omen = {"kind":"cult","deep":1,"end":""}
    page.rev += 1
    run.call(12.)
    expect(strange.deep.size() > 0,"Somebody stands in the dark")
    for d in strange.deep: expect(scene.open_at(d.at) and scene.sectors.darkness(d.at) > .5,"One of them in the light")
    if strange.deep:
        var d: Dictionary = strange.deep[0]
        d.merge({"state":"watch","shown":1.,"time":0.},true)
        d.at = scene.hero+Vector2(90,0)
        run.call(.2)
        expect(d.state == "fright","It is startled")
        run.call(4.)
        expect(not strange.deep.has(d),"And gone")
    page.dark = {"Q1":true,"Q2":true,"Q3":true,"Q4":true}
    page.omen = {"kind":"cult","deep":4,"end":"rise"}
    page.rev += 1
    run.call(6.)
    expect(strange.risen == 1. and strange.god.visible and strange.arms.any(func(a): return a.frame > 0.),"He is awake")
    page.dark = {"Q1":false,"Q2":false,"Q3":false,"Q4":false}
    page.omen = null
    page.game += 1
    page.rev += 1
    run.call(.2)
    expect(strange.eerie == 0. and strange.risen == 0. and strange.deep.is_empty() and not strange.god.visible,"The next game knows nothing of it")
    check_dream(scene,page,run)

# The shared dream: whoever has seen the statuette runs off, the fire burns on the lawn, and they dance about it.
func check_dream(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var fire = scene.strange.fire
    var tell := func(omen, fresh := false):
        page.omen = omen
        page.game += int(fresh)
        page.rev += 1
    var free := func() -> bool: return scene.open_at(fire.AT) and not link.paths.is_point_solid(Vector2i(fire.AT/32.))
    expect(free.call(),"An open lawn")
    for i in 24: expect(scene.open_at(fire.AT+Vector2.from_angle(i*TAU/24)*fire.RING),"Room for the dance at %d" % i)
    page.me = Vector2i(17,7)
    page.ents.bento = Vector2i(18,7)
    tell.call({"kind":"cult","deep":0,"end":"","fire":false,"dancers":0},true)
    run.call(1.)
    expect(free.call() and not fire.node.visible,"No fire yet")
    # He is asked, sees it, and stays until the conversation is over.
    page.talk = "bento"
    run.call(2.)
    page.gone = ["bento"]
    page.ents.bento = Vector2i(16,25)
    page.dark.Q2 = true
    tell.call({"kind":"cult","deep":1,"end":"","fire":true,"dancers":0})
    run.call(1.)
    expect(scene.actors["Seu Bento"].visible and scene.people["Seu Bento"].distance_to(scene.hero) < 200.,"Still there while he speaks")
    page.talk = ""
    var from: Vector2 = scene.people["Seu Bento"]
    run.call(1.)
    expect(scene.people["Seu Bento"].distance_to(from) > 120.,"He runs")
    run.call(9.)
    expect(scene.people["Seu Bento"] == link.NOWHERE and not scene.actors["Seu Bento"].visible and link.fleeing.is_empty(),"And is gone")
    page.rev += 1
    run.call(.2)
    expect(scene.people["Seu Bento"] == link.NOWHERE,"And stays away")
    expect(not free.call() and scene.crown.z > .5,"The fire burns, and takes the light around it")
    # They come one by one, and the page hears when they are in the picture.
    page.events.clear()
    tell.call({"kind":"cult","deep":1,"end":"","fire":true,"dancers":2})
    run.call(6.)
    expect(fire.dancers.size() == 2 and not page.events.has("dance:1"),"They dance, out of sight")
    for d in fire.dancers: expect(((d.at-fire.AT)/fire.RING).length() < 1.05,"In the ring")
    link.place_hero(scene,link.spot(scene,Vector2i(10,17)))
    run.call(1.)
    expect(page.events.count("dance:1") == 1 and not page.events.has("dance:0"),"He sees them")
    link.place_hero(scene,link.spot(scene,Vector2i(26,14)))
    run.call(1.)
    expect(page.events.count("dance:0") == 1,"And no longer")
    # The last picture: the view goes there, and the fire burns on.
    page.events.clear()
    tell.call({"kind":"cult","deep":1,"end":"dance","fire":true,"dancers":3})
    run.call(3.)
    expect(fire.dancers.size() == 3 and not page.events.has("away"),"All of them, and time to look")
    run.call(12.)
    expect(page.events.count("away") == 1 and not page.events.has("dance:1") and fire.node.visible,"The last picture")
    expect(scene.camera.position.distance_to(fire.AT) < 200.,"The view is at the fire: %s" % scene.camera.position)
    # Loaded again with somebody gone: he is not there, and the dance goes on.
    tell.call({"kind":"cult","deep":1,"end":"","fire":true,"dancers":1},true)
    run.call(.2)
    expect(scene.people["Seu Bento"] == link.NOWHERE and fire.dancers.size() == 1 and fire.dancers[0].come == 1.,"As it was left")
    # People pass by just as on any other night, with words of this one.
    var bank = scene.bank
    var passers: Array = bank.CAST.keys().filter(func(id): return id != bank.SITTER and not bank.walkers[id].walk)
    page.words = {}
    for id in passers: page.words[id] = ["Of the dream."]
    tell.call(page.omen,true)
    run.call(.2)
    # Beside the player he stops and speaks of tonight.
    var one: Dictionary = bank.walkers["Gaudério"]
    var beside := func():
        for id in passers: bank.walkers[id].here = false
        bank.pause = 99.
        one.merge({"here":true,"stay":99.,"at":scene.hero+Vector2(60,0),"rest":0.},true)
    beside.call()
    run.call(.2)
    expect(link.remark(scene) == ["Gaudério","Of the dream."] and not one.moving,"He stops and speaks: %s" % [link.remark(scene)])
    scene.actors["Lu"].modulate.a = 1.
    page.chatter = {"who":"me","text":"Listen."}
    tell.call(page.omen,false)
    beside.call()
    run.call(.2)
    expect(bank.saying == scene.HERO and not one.moving,"He stops for him all the same: %s" % bank.saying)
    # Whoever may be talked to is so while the others are heard.
    var she: Dictionary = bank.walkers["Mãe Noemia"]
    one.here = false
    page.events.clear()
    she.merge({"here":true,"stay":99.,"at":scene.hero+Vector2(130,0),"route":[scene.hero+Vector2(130,0),scene.hero+Vector2(-300,0)],"next":1,"way":1,"rest":0.},true)
    run.call(.1)
    expect(page.events.has("near:Mãe Noemia") and she.moving,"She can be talked to while she walks up: %s" % [page.events])
    run.call(3.)
    expect(not she.moving and she.at.distance_to(scene.hero) <= bank.NEAR and link.visitor == "Mãe Noemia","And stops beside him")
    she.here = false
    page.chatter = null
    page.words = {}
    page.gone = []
    page.dark.Q2 = false
    tell.call(null,true)
    run.call(.2)
    expect(free.call() and fire.dancers.is_empty() and scene.crown == Vector3.ZERO and scene.actors["Seu Bento"].visible,"Nothing is left of it")

# Whoever talks to Cláudio stands at his side, still, and goes back when he walks away.
func check_talk(scene: Node, page: Page, run: Callable):
    var link = scene.link
    root.size = Vector2i(1400,1000)
    var cells := [Vector2i(16,3),Vector2i(17,11),Vector2i(12,14),Vector2i(17,21),Vector2i(26,14)]
    var ids: Array = page.ents.keys()
    for n in cells.size(): for around in [Vector2i(1,0),Vector2i(-1,-1),Vector2i(0,1)]:
        var id: String = ids[n]
        for other in ids: page.ents[other] = Vector2i(4+ids.find(other)*4,22 if cells[n].y < 12 else 4)
        page.me = cells[n]
        page.ents[id] = cells[n]+around
        page.game += 1
        page.rev += 1
        run.call(.1)
        var who: String = link.IDS[id]
        page.talk = id
        run.call(3.)
        var gap: Vector2 = scene.people[who]-scene.hero
        expect(absf(gap.x) >= 50. and absf(gap.x) <= 90. and absf(gap.y) < 24.,"%s talks from %s away at %s" % [who,gap,cells[n]])
        expect(not scene.bank.residents[who].moving and scene.actors[who].visible,who+" stands still to talk")
        expect(scene.open_at(scene.people[who]),who+" talks on open ground")
        # The lights go and the game moves him: he stays until the end of the conversation.
        var home: Vector2i = page.ents[id]
        if n == 1:
            home = cells[n]+Vector2i(0,3)
            page.ents[id] = home
            page.rev += 1
            run.call(1.)
            expect(scene.people[who]-scene.hero == gap,who+" stays until the end")
        page.talk = ""
        run.call(.5)
        expect(n == 1 or scene.people[who]-scene.hero == gap,who+" does not run off")
        link.place_hero(scene,link.spot(scene,Vector2i(16,23) if cells[n].y < 12 else Vector2i(16,3)))
        run.call(12.)
        expect(scene.people[who].distance_to(link.middle(scene,home)) < 130. and link.visits.is_empty(),who+" goes back")

# With Lu as the player the two change places: names, height, steps, and a talk side by side.
func check_lead(scene: Node, page: Page, run: Callable):
    var link = scene.link
    page.lead = "lu"
    page.me = Vector2i(17,21)
    page.ents.lu = Vector2i(18,21)
    page.game += 1
    page.rev += 1
    run.call(.2)
    expect(link.name_of(scene.HERO) == "Lu" and scene.looks_of("Lu") == scene.HERO,"The two change places")
    expect(scene.actor_height(scene.HERO) < scene.actor_height("Lu"),"Heights change with them")
    page.talk = "lu"
    run.call(3.)
    expect(absf(scene.people.Lu.x-scene.hero.x) <= 90.,"Cláudio comes to Lu's side")
    page.talk = ""
    # A ghost beside the player is told once, and once more when it is left behind.
    for id in ["Atriz","Dama da Vela"]:
        var w: Dictionary = scene.bank.walkers[id]
        w.merge({"here":true,"shown":1.,"stay":99.,"at":scene.hero+Vector2(60,0)},true)
        page.events.clear()
        run.call(.5)
        expect(page.events == ["ghost:"+id],"Meets %s: %s" % [id,page.events])
        w.merge({"here":false,"shown":0.},true)
        run.call(.3)
        expect(page.events[-1] == "ghost:","Leaves "+id)
    check_guide(scene,page,run)
    check_colonel(scene,page,run)
    check_ze(scene,page,run)
    check_walk(scene,page,run)
    check_miss(scene,page,run)
    # The woman in the window has whoever stands under it, until he walks away.
    page.events.clear()
    var pane = scene.pane
    var from: Vector2 = scene.hero
    scene.hero = Vector2(pane.PANE.get_center().x,pane.PANE.end.y+40.)
    pane.her = 1.
    link.haunt(scene)
    link.haunt(scene)
    scene.hero = from
    link.haunt(scene)
    expect(page.events == ["watch:1","watch:0"],"The window tells who is close: "+str(page.events))
    page.lead = "claudio"
    page.game += 1
    page.rev += 1
    run.call(.1)
    expect(link.name_of(scene.HERO) == scene.HERO,"And back")

# The Coronel walks about near his monument and judges people until the Exu runs him off.
func check_colonel(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var colonel = scene.colonel
    var w: Dictionary = colonel.colonel()
    var x: Dictionary = colonel.exu()
    var lines := {"you":["a","b"],"them":["c","d"],"fright":"e","exu":"f"}
    for start in [Vector2(-200,60),Vector2(210,-30),Vector2(30,190)]:
        seed(5)
        page.stroll = true
        page.coronel = lines
        page.game += 1
        page.rev += 1
        run.call(.2)
        page.events.clear()
        link.place_hero(scene,scene.to_map(Vector2(20,20)))
        run.call(5.)
        expect(not colonel.on(),"He keeps to his own side of the square")
        link.place_hero(scene,colonel.monument()+start)
        run.call(20.)
        expect(not colonel.on(),"He takes his time")
        link.place_hero(scene,scene.to_map(Vector2(20,20)))
        run.call(3.)
        link.place_hero(scene,colonel.monument()+start)
        run.call(colonel.COMES-20.+2.)
        expect(colonel.stage == "here" and w.here and page.events.has("coronel:come"),"The Coronel comes")
        var off := 0
        var heard := {}
        var travelled := 0.
        for i in 1300:
            var from: Vector2 = w.at
            run.call(.1)
            if colonel.stage != "here": break
            travelled += from.distance_to(w.at)
            if not scene.open_at(w.at): off += 1
            if colonel.words: heard[colonel.words[1]] = true
        expect(off == 0 and travelled > 600. and colonel.many >= 3 and heard.size() >= 2,"He walks (%d px, %d off) and judges %d" % [travelled,off,colonel.many])
        # In a conversation he stands and waits.
        page.talk = "coronel"
        run.call(.3)
        var stood: Vector2 = w.at
        run.call(3.)
        expect(w.at == stood and scene.speaker == colonel.WHO,"He stands still to talk")
        page.talk = ""
        # The player stays about him, as anybody would who wants to see what comes next.
        for i in 200:
            if colonel.upset(): break
            if w.at.distance_to(scene.hero) > 380.: link.place_hero(scene,colonel.monument()+start)
            run.call(1.)
        expect(colonel.stage == "omen" and page.events.has("coronel:crack"),"The ground opens: "+colonel.stage)
        expect(scene.open_at(colonel.hole) and colonel.hole.distance_to(scene.hero) > 100. and colonel.seen(colonel.hole),"In the open, not at his feet")
        run.call(7.5)
        expect(page.events.has("coronel:exu") and x.here and scene.crown.z > .5 and colonel.words == [colonel.EXU,"f"],"He has come, and the light goes")
        expect(link.haunted != colonel.WHO,"Nobody talks to the Coronel now")
        var started: Array = [w.at,x.at]
        var ahead := true
        for i in 180:
            run.call(.1)
            if w.here and x.here and i > 25: ahead = ahead and w.at.distance_to(x.at) > 60.
        expect(w.at.distance_to(started[0]) > 250. and x.at.distance_to(started[1]) > 250. and ahead,"The Exu runs after him: %s to %s, %s to %s" % [started[0],w.at,started[1],x.at])
        expect((w.at.x-started[0].x)*(started[0].x-started[1].x) > 0.,"And he runs away from him")
        expect(not w.here and not x.here and page.events.count("coronel:gone") == 1,"Both are gone: %s" % [page.events])
        page.coronel = null
        page.rev += 1
        run.call(6.)
        expect(not colonel.on() and scene.crown.z == 0. and not colonel.glow.visible and scene.told.ember == colonel.AMBER,"The square is as before")
        run.call(6.)
        expect(not w.here,"Only once")
    page.stroll = false

# Zé Pilintra dances at his door, Christopher too, the companion comes, and it rains petals on Lu, whoever plays.
func check_ze(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var ze = scene.ze
    var w: Dictionary = ze.him()
    for i in ze.first+ze.second: expect(not i in [[5,2],[5,3]],"He keeps his hat on")
    # From the drums to where they stop, and to where they come back.
    expect(absf(ze.first.size()*ze.HALF-32.) < .01 and absf(ze.START+ze.DUSK+32.+ze.LOVE-64.1) < .1,"He dances with the song")
    for lead in ["claudio","lu"]:
        page.lead = lead
        page.stroll = true
        page.ze = {"hello":"a","wow":"b","bye":"c","talk":{"first":[["claudio","d"],["lu","e"]],"second":[["ze","h"],["lu","i"],["claudio","j"]],"after":[["claudio","f"],["lu","g"]]}}
        page.ents.lu = Vector2i(17,21)
        page.game += 1
        page.rev += 1
        run.call(.2)
        page.events.clear()
        run.call(3.)
        expect(not ze.on() and not page.events.has("ze:tune"),"Only at his corner")
        # The Coronel, left behind at his monument, does not keep him away.
        var other = scene.colonel
        other.colonel().merge({"here":true,"shown":1.,"at":Vector2(5037,2400)},true)
        other.stage = "here"
        other.told = {"you":["f"],"them":["g"],"fright":"h","exu":"i"}
        link.place_hero(scene,Vector2(5560,960))
        run.call(1.5)
        expect(ze.stage == "dusk" and w.at == ze.DOOR and not w.here and page.events.has("ze:come") and page.events.has("ze:tune"),"First the music: "+ze.stage)
        run.call(3.5)
        expect(w.shown > .9 and scene.told.shape == 1. and not ze.known() and ze.dim > .4,"Then a black shape in the dark")
        run.call(4.5)
        expect(scene.told.shape == 0. and ze.known() and ze.pink > .5 and scene.actors[ze.WHO].modulate.a < .9,"And then himself")
        var stages := {}
        var said := {}
        var off := 0
        var round_ := Rect2(scene.hero,Vector2.ZERO)
        for i in 1300:
            run.call(.1)
            stages[ze.stage] = true
            if ze.words:
                said[ze.words[1]] = ze.words[0]
                if ze.words[1] in ["d","e"]: expect(ze.stage == "first","They talk while he dances")
                if ze.words[1] in ["h","i","j"]: expect(ze.stage == "second","And with him, when he dances for her")
            if w.here and ze.stage != "dusk" and ze.time > 1.2 and not scene.open_at(w.at): off += 1
            if i == 120:
                # Walking away stops it, music too, and it goes on when the player comes back.
                var before: String = ze.stage
                link.place_hero(scene,Vector2(5037,2500))
                run.call(6.)
                expect(ze.stage == before and not ze.near() and not ze.holds("Lu") and page.events.back() == "ze:hush","He waits for the player: %s, %s" % [before,ze.stage])
                expect(ze.dim == 0. and ze.pup == Vector2.INF,"The light is back, and the dog walks")
                link.place_hero(scene,Vector2(5560,960))
                run.call(1.)
            if ze.stage in ["wait","love","second"]:
                expect(ze.pup.distance_to(scene.hero) < 260. and ze.dances(),"Christopher dances around them")
                round_ = round_.expand(ze.pup)
            if ze.stage == "love": expect(scene.people.Lu.distance_to(scene.hero) < 200. and scene.actors.Lu.visible,"The companion has come")
            if ze.stage == "petals":
                expect(not ze.singing and not ze.dances() and (ze.time < 3. or ze.pup == Vector2.INF),"With him go the music and the dance")
                if ze.time > 5. and ze.time < 9.: expect(ze.petals.size() > 60 and ze.petals.all(func(p): return p.foot.distance_to(ze.beloved()) < 90.),"Petals on Lu: %d" % ze.petals.size())
            if ze.over: break
        expect(round_.size.x > 120. and round_.size.y > 60.,"All the way round: %s" % round_)
        for name in ["first","love","second","petals"]: expect(stages.has(name),"All of the scene: %s" % [stages.keys()])
        expect(ze.over and off < 8,"It comes to its end: %s, %d off" % [ze.stage,off])
        var me: String = scene.HERO if lead == "claudio" else "Lu"
        var her: String = "Lu" if lead == "claudio" else scene.HERO
        for line in ["b","c","h"]: expect(said.get(line) == ze.WHO,"He says it")
        for line in ["d","f","j"]: expect(said.get(line) == me,"Cláudio says it: %s" % said)
        for line in ["e","g","i"]: expect(said.get(line) == her,"Lu says it: %s" % said)
        expect(page.events.count("ze:dance") == 2 and page.events.count("ze:petals") == 1 and page.events.count("ze:say:second:2") == 1 and page.events.count("ze:gone") == 1,"The game is told: %s" % [page.events])
        page.ze = null
        page.rev += 1
        run.call(32.)
        expect(ze.petals.is_empty() and w.shown == 0. and not ze.holds("Lu") and scene.dim == 0. and scene.told.crown == Vector4.ZERO,"He and the petals are gone: %d, %s" % [ze.petals.size(),w.shown])
        link.place_hero(scene,Vector2(5037,2500))
        run.call(3.)
        expect(not link.visits.has("Lu"),"The companion goes back to her own evening")
        other.reset()
    page.lead = "claudio"
    page.stroll = false

# Antônio comes to each monument once, after five seconds without a step, and says whose work it is.
func check_guide(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var guide = link.guide
    var w: Dictionary = scene.bank.walkers[guide.WHO]
    page.stroll = true
    page.guide = {}
    for id in guide.WORKS: page.guide[id] = "The line of "+id
    page.game += 1
    page.rev += 1
    run.call(.2)
    run.call(8.)
    expect(not w.here,"Nobody comes before the first step")
    for id in guide.WORKS:
        var work: Vector2 = guide.place(scene,id)
        # Every open side of it from which one may look at it.
        var sides := []
        for i in 8:
            for r in range(20,700,12):
                var at: Vector2 = work+Vector2(r,0).rotated(i*TAU/8.)/Vector2(1,1.6)
                if not scene.free_at(at): continue
                if guide.before(scene,at) == id: sides.append(at)
                break
        expect(sides.size() >= 4,"%s can be seen from %d sides" % [id,sides.size()])
        var clear := 0
        for at in sides:
            link.place_hero(scene,at)
            var by: Vector2 = guide.spot(scene,id)
            expect(by != Vector2.INF and scene.free_at(by) and by.distance_to(at) < scene.bank.NEAR+40.,"Room for him at "+id)
            if absf(by.x-work.x) > guide.WORKS[id][1]+20. or by.y > work.y+guide.WORKS[id][1]/1.6+50.: clear += 1
        expect(clear*2 >= sides.size(),"He stands clear of %s from %d sides of %d" % [id,clear,sides.size()])
        page.events.clear()
        link.place_hero(scene,sides[0])
        run.call(4.5)
        expect(not w.here,"Too soon at "+id)
        run.call(1.2)
        expect(w.here and page.events.has("guide:"+id) and page.events.has("ghost:"+guide.WHO),"He comes to %s: %s" % [id,page.events])
        expect(link.remark(scene) == [guide.WHO,"The line of "+id],"His words at %s: %s" % [id,link.remark(scene)])
        page.chatter = {"who":"lu","text":"Something else"}
        page.guide.erase(id)
        page.rev += 1
        run.call(.2)
        expect(link.remark(scene)[0] == guide.WHO,"He speaks first at "+id)
        page.chatter = null
        page.rev += 1
        run.call(14.)
        expect(w.here,"He stays with whoever stays at "+id)
        page.talk = "antonio"
        run.call(.5)
        expect(scene.speaker == guide.WHO and scene.dialogue,"He talks at "+id)
        page.talk = ""
        link.place_hero(scene,scene.to_map(Vector2(38,-34)))
        run.call(4.)
        expect(not w.here and w.shown == 0.,"He is gone from "+id)
        page.events.clear()
        link.place_hero(scene,sides[0])
        run.call(7.)
        expect(not w.here and not page.events.has("guide:"+id),"Only once at "+id)
    # From one bust to the next, never far from him: he comes along.
    page.guide = {"almeida":"x","amarante":"y"}
    page.rev += 1
    page.events.clear()
    link.place_hero(scene,link.spot(scene,Vector2i(5,18)))
    run.call(6.5)
    expect(w.here and page.events.has("guide:almeida"),"He tells about Almeida")
    page.guide.erase("almeida")
    page.rev += 1
    run.call(14.)
    expect(w.here and not page.events.has("guide:amarante"),"He stays while the player stays")
    var both := Vector2.INF
    for r in range(80,int(guide.LEFT)-20,20): for i in 24:
        var at: Vector2 = w.at+Vector2(r,0).rotated(i*TAU/24.)
        if both == Vector2.INF and scene.free_at(at) and guide.before(scene,at,page.guide) == "amarante" and at.distance_to(scene.hero) > 90.: both = at
    expect(both != Vector2.INF,"A place close to both")
    link.place_hero(scene,both)
    run.call(12.)
    expect(w.here and page.events.has("guide:amarante"),"And comes along to the next: %s" % [page.events])
    # Whoever walks by clicking stops on the path, a little farther away: one bust told, the next one is meant.
    page.guide = {"almeida":"x","amarante":"y","brusque":"z","urbano":"u"}
    page.rev += 1
    for stop in [[Vector2i(5,19),"almeida"],[Vector2i(5,19),"amarante"],[Vector2i(21,4),"brusque"],[Vector2i(22,22),"urbano"]]:
        link.place_hero(scene,scene.to_map(Vector2(38,-34)))
        run.call(4.)
        page.events.clear()
        link.place_hero(scene,link.spot(scene,stop[0]))
        run.call(6.5)
        expect(w.here and page.events.has("guide:"+stop[1]),"From the path he tells about %s: %s" % [stop[1],page.events])
        page.guide.erase(stop[1])
        page.rev += 1
    link.place_hero(scene,scene.to_map(Vector2(38,-34)))
    run.call(4.)
    page.stroll = false
    page.guide = null

# Orlanda crosses to the hotel; later Miss Orlanda comes out of it, flirts, strolls and waves goodbye.
func check_miss(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var miss = scene.miss
    var w: Dictionary = miss.him()
    for path in [miss.IN,miss.OUT,[miss.TRIPOD]]: for at in path: expect(scene.open_at(at),"Her way is open at %s" % at)
    for lead in ["claudio","lu"]:
        page.lead = lead
        page.stroll = true
        page.ents.lu = Vector2i(17,21)
        page.miss = {"passed":false,"hails":0,"wow":"w","hurry":["h1","h2"],"crowd":["x1","x2","x3","x4"],"praise":{"Seu Bento":"b","Fiscal":"b","Dona Tereza":"b","Guri":"b","Leitor":"b","Lu":"b"},"bye":"bye",
            "talk":{"flirt":[["orlanda","f1"],["claudio","f2"],["orlanda","f3"],["claudio","f4"]],"rival":[["lu","r1"],["orlanda","r2"],["lu","r3"],["orlanda","r4"]],"after":[["lu","a1"],["claudio","a2"],["lu","a3"]],"pose":[["lambe","p1"],["orlanda","p2"]],"print":[["lambe","q1"],["claudio","q2"],["lu","q3"],["orlanda","q4"]]}}
        page.game += 1
        page.rev += 1
        link.place_hero(scene,scene.to_map(Vector2(-10,15)))
        run.call(.2)
        page.events.clear()
        run.call(4.)
        expect(not miss.on(),"Only when somebody is by the corner")
        link.place_hero(scene,miss.IN[1]+Vector2(60,60))
        run.call(2.2)
        expect(miss.stage == "cross" and w.here and page.events.has("miss:come") and link.name_of(miss.WHO) == "Orlanda","She comes in, in black: "+miss.stage)
        expect(not w.ghost and w.veil > .8 and miss.shining == 0. and link.remark(scene) == [scene.HERO,"w"],"Almost of flesh and blood: %s" % [link.remark(scene)])
        page.miss.hails = 1
        page.rev += 1
        run.call(.3)
        expect(link.remark(scene) == [miss.WHO,"h1"] and w.moving,"She answers without stopping")
        var stood := 0
        var heard := {}
        for i in 900:
            # The player goes with her.
            if i%10 == 0: link.place_hero(scene,link.spot(scene,link.cell_at(scene,w.at+Vector2(0,120))))
            var at: Vector2 = w.at
            run.call(.1)
            if miss.words: heard[miss.words[0]] = miss.words[1]
            if miss.stage != "cross": break
            if w.here and at == w.at: stood += 1
        expect(stood < 3 and page.events.has("miss:passed") and w.at.distance_to(miss.IN[-1]) < 3.,"All the way to the hotel, stopping %d times" % stood)
        expect(heard.size() >= 4,"They speak of her: %s" % heard)
        page.miss.passed = true
        page.rev += 1
        # At the edge of the path there is only one side left for Lu.
        link.place_hero(scene,Vector2(3105,1200) if lead == "claudio" else miss.OUT[0]+Vector2(60,330))
        run.call(20.)
        expect(not miss.on(),"She takes her time")
        run.call(miss.LATER-18.)
        expect(miss.on() and page.events.has("miss:out"),"And comes out of the hotel")
        run.call(1.5)
        expect(w.ghost and miss.shining > .5 and link.name_of(miss.WHO) == miss.WHO,"In blue, with a light")
        var said := {}
        var stages := {}
        var flew := 0
        var waited := false
        var claudio: String = miss.claudio_is()
        var lu: String = miss.lu_is()
        for i in 1000:
            run.call(.1)
            if miss.words: said[miss.words[1]] = miss.words[0]
            if miss.words and not scene.dialogue: expect(link.remark(scene) == miss.words,"Everybody sees it: %s" % [miss.words])
            if miss.stage == "rival" and miss.chat > 0.: expect(miss.place(miss.lu_is()).distance_to(w.at) > 45.,"Lu does not stand before her")
            stages[miss.stage] = true
            flew = maxi(flew,miss.hearts.size())
            if miss.stage == "flirt" and miss.said == 1 and not waited:
                waited = true
                page.talk = "bento"
                run.call(6.)
                expect(miss.said == 1,"The talk waits for a conversation")
                page.talk = ""
                run.call(.2)
            if miss.stage in ["flirt","rival"]: expect(w.at.distance_to(miss.place(claudio)) < 150.,"Beside Cláudio")
            if miss.stage == "stroll" and miss.talked: break
        expect(stages.has("flirt") and stages.has("kiss") and stages.has("rival") and miss.stage == "stroll" and flew > 0,"She flirts, blows a kiss and meets Lu: %s, %d hearts" % [stages.keys(),flew])
        for line in said: expect(said[line] == {"f1":miss.WHO,"f2":claudio,"f3":miss.WHO,"f4":claudio,"r1":lu,"r2":miss.WHO,"r3":lu,"r4":miss.WHO,"a1":lu,"a2":claudio,"a3":lu}[line],"Who says %s: %s" % [line,said[line]])
        expect(said.size() == 11,"Everything is said: %d" % said.size())
        # She waits for whoever stays behind, and stands to talk.
        link.place_hero(scene,scene.to_map(Vector2(28,-29)))
        run.call(5.)
        var there: Vector2 = w.at
        run.call(5.)
        expect(w.at == there and not miss.near(),"She waits, out of everybody's way")
        link.place_hero(scene,link.spot(scene,link.cell_at(scene,w.at+Vector2(0,100))))
        run.call(1.)
        page.talk = "orlanda"
        run.call(.3)
        there = w.at
        run.call(3.)
        expect(w.at == there and scene.speaker == miss.WHO and scene.dialogue,"She stands to talk")
        page.talk = ""
        var man: Dictionary = miss.lambe()
        var bright := 0.
        for i in 1500:
            if i%10 == 0 and miss.stage in ["stroll","onward","adieu"]: link.place_hero(scene,link.spot(scene,link.cell_at(scene,w.at+Vector2(0,120))))
            run.call(.1)
            stages[miss.stage] = true
            if miss.words == [miss.WHO,"bye"]: said.bye = w.at
            if miss.words: said[miss.words[1]] = miss.words[0] if miss.words[1] != "bye" else w.at
            bright = maxf(bright,miss.flash)
            if miss.stage in ["stop","shot","photo"]: expect(man.here and w.at.distance_to(man.at) < 200. and w.at.x > man.at.x+100.,"He has her before his camera")
            if miss.over: break
        expect(stages.has("stop") and stages.has("adieu") and miss.over and page.events.has("miss:gone"),"To the fountain and to the column: %s" % [stages.keys()])
        expect(bright > .5 and page.events.has("miss:flash") and not man.here,"The photograph is taken, and he goes")
        for line in ["p1","p2","q1","q2","q3","q4"]: expect(said.get(line,"") == {"p1":miss.LAMBE,"p2":miss.WHO,"q1":miss.LAMBE,"q2":claudio,"q3":lu,"q4":miss.WHO}[line],"At the photograph %s: %s" % [line,said.get(line,"")])
        expect(said.has("bye") and said.bye.distance_to(scene.to_map(preload("res://places.gd").LANDMARKS["Yolanda Pereira"])) < 460.,"There she says goodbye")
        page.miss = null
        page.rev += 1
        run.call(6.)
        expect(w.shown == 0. and miss.shining == 0. and miss.sparks.is_empty() and scene.told.crown == Vector4.ZERO and not miss.holds("Lu"),"And nothing is left of her")
    page.lead = "claudio"
    page.stroll = false

# A whole walk with Lu: past the Coronel, to Antônio at the corner, through Zé Pilintra's act and on to every other monument.
func check_walk(scene: Node, page: Page, run: Callable):
    var link = scene.link
    var guide = link.guide
    var colonel = scene.colonel
    var a: Dictionary = scene.bank.walkers[guide.WHO]
    page.lead = "lu"
    page.stroll = true
    page.guide = {}
    for id in guide.WORKS: page.guide[id] = "The line of "+id
    page.coronel = {"you":["a"],"them":["b"],"fright":"c","exu":"d"}
    page.ze = {"hello":"a","wow":"b","bye":"c","talk":{"first":[["claudio","d"]],"second":[["ze","e"]],"after":[["lu","f"]]}}
    page.game += 1
    page.rev += 1
    run.call(.2)
    page.events.clear()
    var to_see := func(id: String) -> Vector2:
        for i in 8: for r in range(20,700,12):
            var at: Vector2 = guide.place(scene,id)+Vector2(r,0).rotated((i+2)*TAU/8.)/Vector2(1,1.6)
            if scene.free_at(at):
                if guide.before(scene,at) == id: return at
                break
        return Vector2.INF
    var visit := func(id: String):
        link.place_hero(scene,scene.to_map(Vector2(38,-34)))
        run.call(3.)
        page.events.clear()
        link.place_hero(scene,to_see.call(id))
        run.call(6.5)
        expect(a.here and page.events.has("guide:"+id),"Antônio at %s, %d from the Coronel (%s, shown %s)" % [id,guide.place(scene,id).distance_to(colonel.colonel().at),colonel.stage,colonel.colonel().shown])
        page.guide.erase(id)
        page.rev += 1
    # Antônio has time for the Coronel's monument before its owner comes, and leaves it to him afterwards.
    visit.call("coronel")
    # Whoever stays with Antônio sees the Coronel come and the sculptor go.
    for i in 60:
        if colonel.on(): break
        run.call(1.)
        expect(a.here or colonel.on(),"Antônio stays")
    run.call(3.)
    expect(colonel.stage == "here" and not a.here,"The Coronel takes his place")
    # On that side of the square long enough for the Coronel.
    for i in 60:
        if colonel.on(): break
        link.place_hero(scene,colonel.monument()+Vector2(-330 if i%2 else -300,330))
        run.call(1.)
    expect(colonel.stage == "here","The Coronel is there")
    page.guide.coronel = "Not now"
    page.rev += 1
    link.place_hero(scene,scene.to_map(Vector2(38,-34)))
    run.call(3.)
    link.place_hero(scene,to_see.call("coronel"))
    run.call(8.)
    expect(not a.here and colonel.colonel().here,"The Coronel has his monument to himself")
    visit.call("simoes")
    link.place_hero(scene,Vector2(5560,960))
    page.events.clear()
    # Walking off in the middle of his act: Antônio is free to come at the next monument.
    run.call(4.)
    expect(scene.ze.on(),"Zé Pilintra has begun")
    visit.call("jogos")
    link.place_hero(scene,Vector2(5560,960))
    for i in 160:
        run.call(1.)
        if scene.ze.over: break
    expect(page.events.has("ze:gone"),"Zé Pilintra comes and goes")
    page.ze = null
    page.rev += 1
    expect(colonel.stage == "here" and colonel.colonel().here,"The Coronel is still at his place: %s, %s" % [colonel.stage,colonel.colonel().here])
    for id in guide.WORKS: if not id in ["simoes","coronel","jogos"]: visit.call(id)
    link.place_hero(scene,scene.to_map(Vector2(38,-34)))
    run.call(4.)
    page.guide = null
    page.coronel = null
    page.lead = "claudio"
    page.stroll = false
    colonel.reset()

# With "guests", "square", "strange" or "scenes" after --, only that part, so that all can run at once.
func check():
    var half: String = (OS.get_cmdline_user_args()+PackedStringArray([""]))[0]
    if half in ["","strange"]: check_nights(check_strange)
    if half in ["","scenes"]: check_nights(check_scenes)
    if half in ["","scenes"]: check_nights(check_escort)
    if half in ["strange","scenes"]:
        if not failures: print("Checks passed: "+half)
        quit(1 if failures else 0)
        return
    if half != "guests": check_link()
    var scene := preload("res://square.tscn").instantiate()
    root.add_child(scene)
    scene.set_process(false)
    expect(scene.dog.distance_to(scene.hero) >= 42 and scene.free_at(scene.dog),"Initial dog position")
    # A missing sheet leaves a hole in the pose, which the game draws as nothing.
    for id in [scene.HERO,scene.DOG]+scene.people.keys():
        expect(scene.cast.bodies.has(id) and scene.cast.bodies[id].size() >= 4,"Poses of "+id)
    for pose in scene.cast.bodies:
        for layers in scene.cast.bodies[pose]:
            expect(layers.size() > 0 and layers.all(func(l): return l != null and l[0] != null),"Missing art in "+pose)
    if failures:
        quit(1)
        return
    for id in scene.people:
        var poses := {}
        for i in 48:
            var frame: int = scene.cast.gesture(id,i*.1)
            expect(frame >= 0 and frame < scene.cast.bodies[id].size(),"Speech frame for "+id)
            poses[frame] = true
        expect(poses.size() >= 3,"Gesture variety for "+id)
    # Fixed-distance gait and dog follow must work between trail samples.
    var companion: Vector2 = scene.dog
    var trail: Array = scene.trail.duplicate()
    var initial: Vector2 = scene.hero
    for i in 40:
        scene.walk(Vector2.LEFT,1./120.)
        expect(scene.running and not scene.bounding,"Trot interrupted at 120 Hz")
    expect(scene.facing_left and scene.heading == 0 and not scene.sprinting,"Walk left")
    expect(absf(scene.stride-initial.distance_to(scene.hero)/104.) < .01,"Walk distance")
    scene.walk(Vector2.DOWN,1./60.,true)
    expect(scene.heading == 1 and scene.sprinting and scene.bounding,"Run down")
    scene.walk(Vector2.UP,1./60.,true)
    expect(scene.heading == -1,"Run up")
    scene.walk(Vector2.ZERO,1./60.)
    expect(not scene.walking and not scene.sprinting and not scene.running,"Stop")
    scene.dog = initial
    scene.hero = initial+Vector2(0,54)
    scene.heel(1.)
    scene.sync_actors(1.)
    var visible: Vector2 = scene.actors[scene.DOG].position
    expect(scene.open_at(visible) and absf(visible.x-initial.x) >= 36,"Dog clears the player")
    if half != "square":
        check_bank(scene)
        check_visits(scene)
        check_parade(scene)
        check_birds(scene)
        check_fireflies(scene)
        check_window(scene)
    if half == "guests":
        if not failures: print("Guests, birds and window passed")
        quit(1 if failures else 0)
        return
    check_follow(scene)
    check_strolls(scene)
    scene.dog_offset = 0.
    scene.hero = initial
    scene.dog = companion
    scene.trail.assign(trail)
    for path in ["walk","run","dash","terrier"]:
        var installed := FileAccess.file_exists(scene.cast.ART+path+".png")
        if not installed: continue
        var cycles = {
            "walk":["profile","toward","away"], "run":["sprint"],
            "dash":["dash_up","dash_down"],
            "terrier":["wag","trot","bound","approach","depart"]
        }
        for key in cycles[path]:
            for pose in scene.cast.bodies[key]:
                var part = pose[0]
                expect(Rect2(Vector2.ZERO,part[0].get_size()).encloses(part[1]),"Out of bounds in "+key)
    # The convention of someone from Pelotas.
    expect(scene.to_map(Vector2(0,30)).y < scene.to_map(Vector2.ZERO).y,"Grande Hotel is up")
    expect(scene.to_map(Vector2(30,0)).x < scene.to_map(Vector2.ZERO).x,"Museu do Doce is left")
    expect(not scene.open_at(scene.to_map(Vector2.ZERO)),"The basin is blocked")
    expect(not scene.open_at(scene.to_map(Vector2(20,-13.5))),"The pond is blocked")
    expect(scene.open_at(scene.to_map(Vector2(37.9,1.7))),"The bench by the Museu crossing is gone")
    expect(scene.open_at(scene.to_map(Vector2(-37.3,2.9))),"The bench by the Prefeitura crossing is gone")
    var seen := flood(scene)
    for id in scene.people:
        var near := false
        for cell in seen:
            if (Vector2(cell*16)+Vector2(8,8)).distance_to(scene.people[id]) < 90: near = true; break
        expect(near and scene.lines.has(id),"Unreachable: "+id)
    for corner in [Vector2(-34,-29.5),Vector2(33,-33),Vector2(-33,33),Vector2(34,32.5),Vector2(0,35),Vector2(0,-35),Vector2(38.8,0),Vector2(-38.8,0),Vector2(26,-9.6),Vector2(31,8),Vector2(-18,-30),
            Vector2(12,18),Vector2(-14,20),Vector2(-8,-22),Vector2(24,-5),Vector2(29,-13),Vector2(-24,12), # lawns, island
            Vector2(0,39),Vector2(0,-40),Vector2(43,5),Vector2(-44,2),Vector2(13.7,48), # streets
            Vector2(0,43.5),Vector2(10,-43),Vector2(47.3,0),Vector2(-47.3,0)]:
        expect(seen.has(Vector2i((scene.standing(corner)/16).floor())),"Side not reached: %s" % corner)
    # Walk from the kerb by the Museu, through the plaza, to the kerb by the Prefeitura,
    # then up to the Grande Hotel. No step may jump the view.
    scene.people.clear()
    scene.hero = scene.standing(Vector2(38.5,.1))
    scene.dog = scene.hero
    scene.trail.assign([scene.hero])
    scene.sync_actors(1.)
    var longest := 0.
    var route := [Vector2(8.8,.4),Vector2(6.5,5.5),Vector2(0,8.3),Vector2(-6.5,5.5),Vector2(-8.8,.3),Vector2(-24.4,.2),Vector2(-8.8,.3),Vector2(-6,6),Vector2(-.6,8.3),Vector2(-.6,24),Vector2(-.3,35),Vector2(0,43.2)]
    for stop in route:
        var goal: Vector2 = scene.to_map(stop)
        var steps := 0
        while scene.hero.distance_to(goal) > 14 and steps < 900:
            var before: Vector2 = scene.view_corner()
            scene.walk((goal-scene.hero)/scene.PACE,1./60.,true)
            longest = maxf(longest,before.distance_to(scene.view_corner()))
            steps += 1
        expect(steps < 900,"Stuck on the way to %s at %s" % [stop,scene.hero])
        expect(scene.open_at(scene.dog) and scene.dog.distance_to(scene.hero) < 170,"Dog follows")
    expect(longest < 16,"The view jumped %.1f px" % longest)
    check_blackout(scene)
    press(scene,KEY_R)
    expect(scene.weather == "rain","R changes the weather")
    press(scene,KEY_M)
    expect(scene.atlas,"Map")
    # No view may need more lamps than the shaders take.
    var most := 0
    for x in range(700,5800,200): for y in range(500,3200,200):
        scene.hero = Vector2(x,y)
        var near := Rect2(scene.view_corner(),scene.SIZE).grow(430)
        most = maxi(most,scene.lamps.filter(func(l): return near.has_point(l.position)).size())
    expect(most <= scene.MAX_LAMPS,"%d lamps in one view" % most)
    if not failures: print("Study checks passed: %d cells, longest view step %.1f px, %d lamps" % [seen.size(),longest,most])
    quit(1 if failures else 0)
