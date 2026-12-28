shader_type canvas_item;
#include "res://night.gdshaderinc"
varying vec4 shade;
varying vec2 at;
varying float foot;
// Things painted on the ground (benches, bushes, walls, cars) hide whoever stands behind them.
uniform float keyed = 1.; // 0 for sheets that already have transparency
uniform float ghost = 0.;
uniform float gleam = 0.; // what is wet catches a little light even in the dark
uniform float shape = 0.; // only a black shape of him
uniform vec3 own = vec3(.26,.62,.46); // the colour of that light
uniform float keep = .35; // how much of its colours a ghost keeps
uniform float body = 0.; // and how much more there is of it
uniform vec3 pale = vec3(.62,.80,1.); // of a ghost
uniform sampler2D front : filter_nearest;

void vertex() {
    shade = COLOR;
    at = (MODEL_MATRIX * vec4(VERTEX,0.,1.)).xy;
    foot = MODEL_MATRIX[3].y;
}
void fragment() {
    vec4 c = texture(TEXTURE, UV);
    // Both the bright magenta and rose sheets are JPEGs.
    float chroma = keyed * min(c.r - c.g, c.b - c.g);
    c.a *= 1. - smoothstep(.07,.265,chroma);
    c.rb -= vec2(max(chroma-.02,0.)) * .78;
    c.rgb *= mix(vec3(.96,.92,.86),vec3(.05,.065,.11)+vec3(.52,.57,.68)*sight(vec2(at.x,foot)),dark(vec2(at.x,foot)));
    c.rgb = max(c.rgb,texture(TEXTURE,UV).rgb * own * gleam);
    c.rgb *= left(vec2(at.x,foot))*(1.-shape);
    COLOR = c * shade;
    if (ghost > 0.) {
        // Pale and thin under the lamps, clearer when the lights are out.
        float gloom = dark(vec2(at.x,foot));
        vec4 t = texture(TEXTURE,UV);
        float grey = dot(t.rgb,vec3(.3,.55,.15));
        COLOR.rgb = mix(vec3(grey),t.rgb,keep) * pale * 1.15 + vec3(.03,.06,.10) * pale;
        float hem = smoothstep(0.,26.,foot-at.y);
        COLOR.a = t.a * min(1.,mix(.42,.74,gloom)+body) * mix(.15,1.,hem) * (.90+.10*sin(TIME*1.7+at.y*.05));
    }
    vec2 row = floor(texture(front,at/extent).rg*255.+.5);
    if (row.x*256.+row.y > foot+3.) COLOR.a = 0.;
}
