shader_type canvas_item;
// Standing pieces: monuments, trees. COLOR.a carries how far a crown has faded. Red above 1 marks
// what is up in the air: nothing painted on the ground hides it.
#include "res://night.gdshaderinc"
uniform int count;
uniform vec4 lamps[40];
uniform float trunk = 0.; // part of the height, from the base, that never fades
uniform float water = 0.;
uniform float blood = 0.; // Carmen's second card: how far the water has turned red
uniform float slime = 0.; // the doctor of the toads: how far it has turned green
varying vec2 at;
varying float foot;
varying float fade;
varying float aloft;

// Things painted on the ground (benches, bushes, walls, cars) hide whoever stands behind them.
uniform sampler2D front : filter_nearest;

void vertex() {
    at = (MODEL_MATRIX * vec4(VERTEX,0.,1.)).xy;
    foot = MODEL_MATRIX[3].y;
    fade = COLOR.a;
    aloft = step(1.5,COLOR.r);
}

void fragment() {
    vec4 t = texture(TEXTURE,UV);
    float warm = 0.;
    for(int i = 0; i < count; i++) {
        vec2 d = (at - lamps[i].xy + vec2(0.,lamps[i].z*.8)) / lamps[i].z;
        if (dot(d,d) > 4.) continue;
        // a lamp behind the piece only grazes it
        warm += lamps[i].w * exp(-dot(d,d)*1.5) * mix(.35,1.,smoothstep(-90.,30.,lamps[i].y-foot));
    }
    // A tall piece belongs to the sector where it stands.
    float out_here = dark(vec2(at.x,foot));
    vec3 c = t.rgb * night(at,out_here);
    c += t.rgb * flame(vec3(1.,.68,.36)) * min(warm,1.4) * .95;
    // The water is the only part of the fountain that is bluer than it is red.
    float own = water * smoothstep(.015,.07,t.b-t.r);
    float wet = own * blood;
    float moss = own * slime * mix(.6,1.,slime);
    c = mix(c,vec3(1.75,.16,.14)*dot(c,vec3(.3,.4,.3)),wet);
    c = mix(c,vec3(.42,1.55,.30)*dot(c,vec3(.3,.4,.3)),moss);
    c += water * (1.-.9*out_here) * mix(mix(vec3(1.),vec3(1.6,.12,.1),wet),vec3(.7,1.5,.35),moss) * smoothstep(.06,.2,t.b-t.r) * vec3(.10,.15,.20) * max(0.,sin(at.y*.45-TIME*10.+at.x*.12));
    vec2 base = vec2(at.x,foot);
    c = c*left(base) + t.rgb*ember*shed(base);
    float keep = smoothstep(1.-trunk-.12,1.-trunk+.04,UV.y);
    COLOR = vec4(c,t.a * mix(fade,1.,trunk > 0. ? keep : 0.));
    vec2 row = floor(texture(front,at/extent).rg*255.+.5);
    if (row.x*256.+row.y > foot+3. && aloft < .5) COLOR.a = 0.;
}
