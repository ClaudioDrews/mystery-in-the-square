extends RefCounted

# Positions in units of the plan (2 m): x grows to the east, z to the south.
# On screen the south is up: Grande Hotel up, Theatro down, Museu left, Prefeitura right.
const START = Vector2(-1.5,-5.6)
const CAST = {
    "Lu": Vector2(3.2,-5.4),
    "Dona Tereza": Vector2(9.6,4.2),
    "Guri": Vector2(13.6,-13.2),
    "Leitor": Vector2(0.4,25.5),
    "Seu Bento": Vector2(-25.6,1.3),
    "Fiscal": Vector2(-18.2,-31.5),
}
# Name shown in the plaque for the closest landmark. Places come from tools/plan.json.
const LANDMARKS = {
    "Fonte das Nereidas": Vector2(0,0),
    "Monumento às Mães": Vector2(13,4.7),
    "Lago": Vector2(26.9,-11.6),
    "Parquinho": Vector2(31.7,10.5),
    "Coronel Pedro Osório": Vector2(-28.7,.4),
    "Relógio de Sol": Vector2(3.4,-32.2),
    "Dr. Brusque Filho": Vector2(12.4,-27.7),
    "Dr. Urbano Garcia": Vector2(13.6,27.7),
    "Yolanda Pereira": Vector2(-22.2,-25.8),
    "Simões Lopes Neto": Vector2(-25.6,33),
    "Dr. Francisco Amarante": Vector2(-21.5,27.5),
    "Domingos José de Almeida": Vector2(-24,16.4),
    "Dr. Miguel Barcellos": Vector2(-24.8,-13.8),
    "Jogos Intermunicipais": Vector2(-32.4,24.6),
}
const SIDES = {"Grande Hotel":Vector2.UP, "Theatro Sete de Abril":Vector2.DOWN,
    "Museu do Doce":Vector2.LEFT, "Prefeitura":Vector2.RIGHT}
