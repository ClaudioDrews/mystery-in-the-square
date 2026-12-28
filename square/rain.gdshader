shader_type canvas_item;
// The drizzle and the rain, moved by the graphics card: one still mesh of lines, drawn over the view.
// VERTEX is the drop (its place in the study's view), UV.x its nearness, and UV.y the part:
// COLOR.r is its rank: the first ones are the drizzle, the others the heavy drops of the rain.
// COLOR.g is 1 for the fine drops that only the drizzle has.
// -1 and -2 the ends of the streak, from 0 up an angle of the ring it leaves on hard ground.
#include "res://night.gdshaderinc"
uniform sampler2D mask : filter_nearest; // G hard surface
uniform vec2 view;
uniform vec2 corner;
uniform float falling; // 0 dry, SHARE the full drizzle, 1 the full rain
const float SHARE = .3;

void vertex() {
    vec2 at = VERTEX/vec2(1400.,1000.)*view;
    float near = UV.x;
    float heavy = step(SHARE,COLOR.r);
    float there = smoothstep(COLOR.r-.04,COLOR.r+.04,falling*1.08-.04);
    // Its small drops are easier to see while nothing heavier falls.
    float fine = 1.-smoothstep(SHARE,.8,falling);
    there *= mix(1.,fine,COLOR.g);
    if (UV.y < 0.) {
        float fall = (224.+near*238.)*(1.+heavy*1.35)*TIME;
        vec2 p = mod(at+vec2(-.18,1.)*fall-corner,view);
        COLOR = vec4(.72,.83,.94,there*(.045+near*.125)*(1.+heavy*1.3+fine*1.1)*(1.-.75*dark(p+corner)));
        VERTEX = p + (UV.y < -1.5 ? vec2(-1.,6.)*(1.+near)*(1.+heavy*3.2+fine*.7) : vec2(0.));
    } else {
        float t = fract(TIME*1.6+VERTEX.x);
        vec2 p = mod(at-corner,view);
        float hard = textureLod(mask,(p+corner)/extent,0.).g;
        COLOR = vec4(.85,.85,.90,there*(.34-t)*(.52+.35*fine)*(1.-.85*dark(p+corner)));
        VERTEX = t < .34 && hard > .5 && there > 0. ? p+vec2(cos(UV.y),sin(UV.y)*.30)*t*18. : vec2(-99.);
    }
}
