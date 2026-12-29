shader_type canvas_item;
// The table at the Mercado (cafe.gd): the green skin shines, as that of a frog, and the lamps tremble a little.
uniform float time = 0.;

void fragment() {
    vec3 c = texture(TEXTURE,UV).rgb;
    // The skin is the only bright green with little blue in it; the plants and the trees are far darker.
    float skin = smoothstep(.36,.50,c.g)*smoothstep(1.12,1.28,c.g/max(c.r,.01))*smoothstep(1.45,1.8,c.g/max(c.b,.01));
    vec2 at = floor(FRAGCOORD.xy/3.)*3.;
    float band = fract((at.x*.6+at.y)/420.-time*.28);
    c += skin*vec3(.34,.42,.20)*smoothstep(.10,.0,abs(band-.5));
    c *= 1.+skin*.07*sin(time*2.4);
    float lamp = smoothstep(.55,.85,c.r)*smoothstep(.12,.30,c.r-c.b);
    c *= 1.+lamp*(.05*sin(time*3.1)+.03*sin(time*7.7));
    COLOR.rgb = c;
}
