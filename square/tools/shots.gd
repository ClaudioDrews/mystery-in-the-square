extends SceneTree
# Stills: godot --script tools/shots.gd -- OUT_DIR [NAME...]
const SPOTS = {"fountain":Vector2(-1.5,-5.6), "simoes":Vector2(-26,35), "corner_nw":Vector2(-33,-28.6),
    "playground":Vector2(30,4), "hotel":Vector2(.4,35), "pond":Vector2(26,-9.6), "esplanade":Vector2(-17,-31),
    "sundial":Vector2(5,-35), "brusque":Vector2(13,-35), "coronel":Vector2(-25,-1),
    "left_row":Vector2(28,42), "right_row":Vector2(-26,42), "cars":Vector2(-43,15),
    "behind_bench":Vector2(12.5,-32.6), "behind_car":Vector2(12.6,-35.7), "street":Vector2(0,-41), "lawn":Vector2(-11,20.5),
    "behind_wall":Vector2(20,-15.2), "opposite":Vector2(4,43.4), "museu_crossing":Vector2(38.6,1.7), "prefeitura_crossing":Vector2(-38.6,1.7),
    "edge_museu":Vector2(12.3,1), "edge_theatro":Vector2(-1.5,-13), "edge_prefeitura":Vector2(-10.5,1), "edge_hotel":Vector2(4,33)}
# Sectors out in each edge still, seen from their border.
const OUT = {"edge_museu":[3], "edge_theatro":[0], "edge_prefeitura":[2], "edge_hotel":[1], "map_dark":[0,3]}
func _initialize(): call_deferred("run")
func run():
    var out := OS.get_cmdline_user_args()[0]
    var scene := preload("res://square.tscn").instantiate()
    root.add_child(scene)
    scene.set_process(false)
    var only := OS.get_cmdline_user_args().slice(1)
    for id in SPOTS.keys()+["blackout","blackout_lawn","blackout_hotel","map","map_dark","failing"]:
        if only and not id in only: continue
        scene.hero = scene.standing(SPOTS.get(id.trim_prefix("blackout_"),SPOTS.fountain))
        scene.dog = scene.standing(SPOTS.get(id.trim_prefix("blackout_"),SPOTS.fountain)+Vector2(-.9,-.3))
        for q in 4: scene.sectors.dark[q] = id.begins_with("blackout") or q in OUT.get(id,[])
        scene.sectors.cover()
        if id == "failing": scene.sectors.cut()
        scene.atlas = id.begins_with("map")
        scene.elapsed += 1.
        scene.advance(3.)
        for i in 4: await process_frame
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png(out+"/"+id+".png")
    # Each weather in the same place.
    for sky in scene.WEATHER:
        if only and not "sky_"+sky in only: continue
        scene.hero = scene.standing(SPOTS.fountain)
        scene.dog = scene.standing(SPOTS.fountain+Vector2(-.9,-.3))
        for q in 4: scene.sectors.dark[q] = false
        scene.weather = sky
        scene.settle_weather()
        scene.advance(3.)
        for i in 4: await process_frame
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png(out+"/sky_"+sky+".png")
    # One moving moment of each character of the bank, with the lights on and off.
    for id in scene.bank.walkers:
        if not scene.bank.CAST.has(id): continue # those a case brings have no picture of their own here
        for out_q in [false,true]:
            var tag: String = "bank_"+scene.bank.CAST[id].sheet+("_dark" if out_q else "")
            if only and not tag in only: continue
            scene.atlas = false
            scene.sectors.failing = -1
            for q in 4: scene.sectors.dark[q] = out_q
            for i in 60: scene.bank.advance(.1,Vector2.ZERO,"")
            scene.hero = scene.bank.walkers[id].at+Vector2(150,50)
            scene.dog = scene.hero+Vector2(50,10)
            scene.advance(.4)
            for i in 4: await process_frame
            await RenderingServer.frame_post_draw
            root.get_texture().get_image().save_png(out+"/"+tag+".png")
    quit()
