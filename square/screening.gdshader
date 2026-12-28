shader_type canvas_item;
// The film of "The Last Screening" on the front of the Theatro: light that takes the shape and the
// colour of whatever it falls on. The front is the texture of the node; the film comes from its viewport.
uniform sampler2D film : filter_linear;
uniform vec4 frame; // where the film falls on the picture: corner and size, from 0 to 1
uniform float beam = 0.; // the lamp of the projector
uniform float shows = 0.; // how much of the light is film; the rest is white
uniform float time = 0.;
uniform float dusk = .5;

float noise(vec2 p) { return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }

void fragment() {
    vec3 wall = texture(TEXTURE,UV).rgb;
    float relief = dot(wall,vec3(.3,.55,.15));
    // It hangs a little crooked, wider at the top, and trembles as film does.
    float tick = floor(time*16.);
    vec2 p = (UV-frame.xy)/frame.zw-.5;
    p = mat2(vec2(1.,.028),vec2(-.045,1.))*p;
    p.x /= 1.-p.y*.05;
    p += vec2(noise(vec2(tick,1.))-.5,noise(vec2(tick,2.))-.5)*vec2(.0025,.005);
    vec2 at = p+.5;
    vec2 edge = smoothstep(vec2(-.004),vec2(.006),at)*smoothstep(vec2(-.004),vec2(.006),1.-at);
    float inside = edge.x*edge.y;
    vec3 old = texture(film,clamp(at,0.,1.)).rgb;
    float grey = dot(old,vec3(.3,.59,.11));
    // Black and white, with the blacks a little washed out and the lights burnt.
    old = vec3(smoothstep(-.02,.78,grey)*.96+.035);
    old *= 1.-dot(p,p)*.75;
    vec2 grain = floor(at*vec2(320.,240.));
    old += (noise(grain+tick)-.5)*.12;
    float line = noise(vec2(floor(tick/5.),7.));
    old += .22*step(.55,line)*smoothstep(.0022,.0,abs(at.x-line*.9-.02*noise(vec2(tick,3.))));
    vec2 speck = at-vec2(noise(vec2(tick,4.)),noise(vec2(tick,5.)));
    old *= 1.-.8*smoothstep(.011,.007,length(speck*vec2(1.33,1.)))*step(.7,noise(vec2(tick,6.)));
    vec3 light = mix(vec3(1.,.97,.91)*(1.-dot(p,p)*.45),old,shows);
    float flicker = .94+.06*noise(vec2(tick,8.));
    // What the light does not hit still gets some of it back from the street.
    float spill = beam*.16*smoothstep(1.35,.45,length(p));
    vec3 paint = mix(vec3(.72+relief*.75),wall*1.6+.35,mix(.35,.16,shows));
    light = pow(max(light,0.),vec3(1.12))*1.35;
    // The coloured glass is dark with nobody inside, and where the film is, it is all one sees.
    float glass = smoothstep(.12,.3,wall.g-wall.r*.85);
    wall *= 1.-.62*glass;
    float own = (dusk+spill*2.)*(1.-.72*inside*beam*shows);
    COLOR = vec4(wall*own+wall*vec3(1.,.86,.66)*spill+paint*light*inside*beam*flicker*mix(.62,1.,shows),1.);
}
