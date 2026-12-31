// The light left in the square. A dark sector shows only a little around Cláudio's feet.
uniform vec4 outage; // how far each of the four sectors is out
uniform sampler2D sectors : filter_linear, repeat_disable; // share of each sector
uniform vec2 extent;
uniform vec2 hero;
uniform vec3 sky = vec3(1.); // the weather over the lit sectors

uniform float eerie = 0.; // a cult is about: the lamps burn green
uniform float gold = 0.; // or yellow, when it is the King's night
uniform float rose = 0.; // Valentine's night: they burn between pink and red
uniform float risen = 0.; // and who they were calling gives a light of its own

uniform vec4 crown = vec4(0.); // the King in Yellow: his ground, and how much he takes from the light around him; last, how much goes everywhere (Zé Pilintra)

uniform vec3 ember = vec3(1.,.74,.12); // the colour of his own

// What is left of the light near him.
float left(vec2 p) {
    if (crown.w > 0.) return 1.-crown.w;
    if (crown.z <= 0.) return 1.;
    vec2 d = (p-crown.xy)/vec2(400.,270.);
    return 1.-.90*crown.z*exp(-dot(d,d)*1.4);
}

// And the yellow he gives, which reaches no farther than his feet.
float shed(vec2 p) {
    if (crown.z <= 0.) return 0.;
    vec2 d = (p-crown.xy)/vec2(92.,46.);
    return crown.z*exp(-dot(d,d));
}

float dark(vec2 p) {
    return min(1.,dot(texture(sectors,p/extent),outage));
}

float sight(vec2 p) {
    vec2 d = (p-hero) / vec2(300.,200.);
    return exp(-dot(d,d)*1.5);
}

vec3 odd(vec3 green, vec3 yellow) {
    return mix(green,yellow,gold);
}

vec3 night(vec2 p, float d) {
    vec3 lit = vec3(.56,.62,.80)*sky*mix(vec3(1.),vec3(1.14,.86,.86),rose)*mix(vec3(1.),odd(vec3(.62,.98,.80),vec3(1.06,.90,.50)),eerie);
    vec3 gloom = mix(vec3(.045,.06,.105),odd(vec3(.030,.082,.066),vec3(.066,.054,.026)),eerie)+mix(vec3(.24,.28,.38),odd(vec3(.18,.33,.29),vec3(.36,.30,.17)),eerie)*sight(p);
    gloom += vec3(.10,.06,.055)*rose; // candles all around
    return mix(lit,gloom+vec3(.05,.21,.12)*risen,d);
}

// The colour of the lamps.
vec3 flame(vec3 amber) {
    return mix(mix(amber,vec3(1.,.25,.27),rose),odd(vec3(.30,1.,.52),vec3(.98,.80,.10)),eerie);
}
