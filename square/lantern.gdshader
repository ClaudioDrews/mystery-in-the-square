shader_type canvas_item;
#include "res://night.gdshaderinc"
varying vec2 at;
varying float foot;
// Things painted on the ground (benches, bushes, walls, cars) hide whoever stands behind them.
uniform sampler2D front : filter_nearest;
void vertex() {
    at = (MODEL_MATRIX * vec4(VERTEX,0.,1.)).xy;
    foot = MODEL_MATRIX[3].y;
}
void fragment() {
    vec2 base = vec2(at.x,foot);
    COLOR.rgb *= mix(vec3(1.),night(base,1.)*1.4,dark(base))*mix(1.,left(base),.8);
    vec2 row = floor(texture(front,at/extent).rg*255.+.5);
    if (row.x*256.+row.y > foot+3.) COLOR.a = 0.;
}
