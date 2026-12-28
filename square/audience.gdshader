shader_type canvas_item;
// Those who watch the film (screening.gd), from behind: dark, with its light on the edges of their hair and shoulders.
uniform vec3 night = vec3(.2,.21,.32);
uniform float beam = 0.;

vec4 keyed(vec4 c) {
    // The magenta and rose sheets are JPEGs, as in figure.gdshader.
    float chroma = min(c.r-c.g,c.b-c.g);
    c.a *= 1.-smoothstep(.07,.265,chroma);
    c.rb -= vec2(max(chroma-.02,0.))*.78;
    return c;
}
void fragment() {
    vec4 c = keyed(texture(TEXTURE,UV));
    vec2 px = fwidth(UV)*2.2;
    float air = 0.;
    for (int i = -1; i < 2; i++) air += 1.-keyed(texture(TEXTURE,UV+vec2(float(i)*px.x,-px.y))).a;
    c.rgb = c.rgb*night+(c.rgb*.9+.12)*vec3(.98,.95,.88)*beam*.75*clamp(air/3.,0.,1.);
    COLOR = c;
}
