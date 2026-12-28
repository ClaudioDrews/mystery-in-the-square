shader_type canvas_item;
// Fog over the ground, the trees and the people: two sheets of the same noise, drifting apart.
#include "res://night.gdshaderinc"
uniform sampler2D banks : filter_linear, repeat_enable;
uniform float mist; // 0 clear to 1 thick
uniform vec2 corner;
uniform vec2 view;

void fragment() {
    vec2 p = floor((corner+UV*view)/4.)*4.;
    float low = texture(banks,p/vec2(1500.,900.)+TIME*vec2(.011,.002)).r;
    float high = texture(banks,p/vec2(760.,430.)-TIME*vec2(.017,-.003)).r;
    float bank = smoothstep(.22,.80,low*.62+high*.38);
    // Thicker far away, at the top of the view, and thinner around Cláudio.
    vec2 d = (p-hero+vec2(0.,50.))/vec2(330.,230.);
    float thick = (.20+.62*bank)*mix(1.12,.80,UV.y)*mix(.50,1.,smoothstep(.2,1.5,length(d)));
    // A little grain keeps it from looking like a smooth veil over the pixels.
    float grain = fract(sin(dot(mod(p,997.),vec2(.581,.923)))*1327.);
    float out_here = dark(p);
    COLOR = vec4(mix(mix(vec3(.31,.37,.50),odd(vec3(.25,.52,.40),vec3(.60,.50,.16)),eerie),mix(vec3(.055,.065,.09),odd(vec3(.035,.095,.070),vec3(.105,.085,.030)),eerie)+vec3(.02,.10,.055)*risen,out_here)*left(p), mist*thick*(.96+.08*grain));
}
