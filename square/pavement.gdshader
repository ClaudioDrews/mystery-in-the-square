shader_type canvas_item;

#include "res://night.gdshaderinc"
uniform float wet; // 0 dry, 1 after a drizzle, more in the rain
uniform int count;
uniform vec4 lamps[40]; // ground x, ground y, projected height in map pixels, and power
uniform float starry = 0.; // it is the King's night
uniform sampler2D mask : filter_nearest; // G hard surface, B water

varying vec2 place; // on the whole map: the ground comes in tiles

void vertex() { place = (MODEL_MATRIX * vec4(VERTEX,0.,1.)).xy; }

void fragment() {
    vec2 p = floor(place / 2.) * 2.;
    vec3 stone = texture(TEXTURE,UV).rgb;
    vec4 kind = texture(mask,place/extent);
    float out_here = dark(p);
    vec3 c = stone * night(p,out_here);
    // Warm panes lose their interior light along with the street lights.
    if (p.y < 850.) {
        float lit = smoothstep(.60,.97,stone.r) * smoothstep(.22,.55,stone.r-stone.b);
        c += lit * stone * mix(vec3(.56,.38,.17),vec3(-.24,-.28,-.31),out_here);
    }
    float wave = sin(p.y*1.53 + TIME*3. + floor(p.x/8.)*.7);
    float grain = fract(sin(dot(mod(p,997.),vec2(.581,.923))) * 1327.);
    // Damp stone is darker, soaked stone more so; the lamps on it make up for that.
    c *= 1.-kind.g*(.12*min(wet,1.)+.13*max(0.,wet-1.));
    // A thin film of drizzle already mirrors the lamps.
    float film = wet + .55*min(wet,1.)*max(0.,2.3-wet);
    float pools = 0.;
    float shine = 0.;
    float glow = 0.; // on the water, a longer and looser image of the lamp
    for(int i = 0; i < count; i++) {
        vec2 d = (p - lamps[i].xy) / lamps[i].z;
        if (abs(d.x) > 2.4 || abs(d.y) > 2.) continue;
        pools += lamps[i].w * exp(-dot(d*d,vec2(1.3,5.)));
        d.x += .025*wave;
        shine += lamps[i].w * exp(-d.x*d.x*37. - (d.y-.48)*(d.y-.48)*3.) * smoothstep(-.03,.18,d.y);
        if (kind.b > .5) {
            d.x += .05*sin(p.y*.21+TIME*1.3);
            glow += lamps[i].w * exp(-d.x*d.x*20. - (d.y-.65)*(d.y-.65)*1.5) * smoothstep(-.05,.2,d.y);
        }
    }
    vec3 amber = flame(vec3(1.,.62,.27));
    c += amber * (stone * .85 * min(pools,1.5) +
        kind.g * film * min(shine,1.6) * (.07 + .17*grain + .06*wave));
    float ripples = sin(p.y*.40 + TIME*1.9 + sin(p.x*.04+TIME) + wave*.27);
    c += kind.b * vec3(.048,.085,.11) * (1.-.92*out_here) * smoothstep(.67,1.,ripples) * grain;
    c += kind.b * amber * min(glow,1.5) * (.10+.42*smoothstep(-.1,.9,sin(p.y*.55-TIME*1.7+sin(p.x*.06+TIME*.8)*1.6)));
    // On the King's night the water is black, and there are stars in it that no sky has.
    float deep = kind.b*eerie*gold*starry;
    if (deep > 0.) {
        vec2 cell = floor(p/26.);
        float seed = fract(sin(dot(cell,vec2(12.98,78.23)))*4375.5);
        vec2 spot = (cell+vec2(.25+.5*fract(seed*7.),.25+.5*fract(seed*13.)))*26.;
        float star = step(.72,seed)*exp(-dot(p-spot,p-spot)*.16)*(.35+.65*sin(TIME*(.6+seed)+seed*40.));
        c = mix(c,vec3(.012,.010,.020)+vec3(1.,.86,.42)*max(star,0.),deep*.93);
    }
    c = c*left(p) + (stone*.8+.05)*ember*shed(p);
    COLOR = vec4(c,1.);
}
