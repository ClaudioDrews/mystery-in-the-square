shader_type canvas_item;
// The last scenes of the datacenter (finale.gd): the lamps tremble, and what grows in the grass glows by itself.
uniform float time = 0.;

void fragment() {
    vec3 c = texture(TEXTURE,UV).rgb;
    float lamp = smoothstep(.60,.90,c.r)*smoothstep(.10,.30,c.r-c.b);
    c *= 1.+lamp*(.05*sin(time*3.1)+.03*sin(time*7.7));
    float spore = smoothstep(.45,.70,c.g)*smoothstep(.10,.25,c.g-c.r);
    c *= 1.+spore*(.30+.30*sin(time*1.7+UV.x*19.));
    COLOR.rgb = c;
}
