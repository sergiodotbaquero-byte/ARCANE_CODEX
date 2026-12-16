/* Codex Hobby Center — vocabulario de Magic en español.
   Traducciones de colores, tipos, habilidades, formatos y alias de búsqueda.
   Las claves de los diccionarios van normalizadas: minúsculas y sin tildes. */
(function () {
  "use strict"

  var M = {}

  M.colores = { W: "Blanco", U: "Azul", B: "Negro", R: "Rojo", G: "Verde", C: "Incoloro" }
  M.ordenColores = ["W", "U", "B", "R", "G"]

  M.rarezas = { c: "Común", u: "Infrecuente", r: "Rara", m: "Mítica", s: "Especial" }
  M.ordenRareza = { c: 0, u: 1, r: 2, s: 2.5, m: 3 }

  M.formatos = {
    standard: "Estándar", pioneer: "Pioneer", modern: "Modern", legacy: "Legacy", vintage: "Vintage",
    commander: "Commander", pauper: "Pauper", brawl: "Brawl", standardbrawl: "Brawl estándar",
    historic: "Histórico", timeless: "Timeless", alchemy: "Alquimia", explorer: "Explorer",
    oathbreaker: "Oathbreaker", penny: "Penny Dreadful", duel: "Duel Commander",
    paupercommander: "Pauper Commander", predh: "PreDH", premodern: "Premodern",
    oldschool: "Old School", gladiator: "Gladiator", future: "Estándar futuro",
  }
  // los que se muestran en la ficha de cada carta
  M.formatosFicha = ["standard", "pioneer", "modern", "legacy", "vintage", "commander", "pauper", "brawl", "historic", "timeless", "oathbreaker", "premodern"]

  M.idiomas = {
    en: "Inglés", es: "Español", ja: "Japonés", fr: "Francés", de: "Alemán", it: "Italiano",
    pt: "Portugués", ru: "Ruso", ko: "Coreano", zhs: "Chino simplificado", zht: "Chino tradicional", ph: "Pirexiano",
  }
  M.acabados = { n: "Normal", f: "Foil", e: "Foil grabado" }
  M.condiciones = { NM: "Casi nueva", LP: "Poco jugada", MP: "Jugada", HP: "Muy jugada", DMG: "Dañada" }

  M.tiposSet = {
    core: "Colección básica", expansion: "Expansión", masters: "Masters", draft_innovation: "Draft especial",
    commander: "Commander", duel_deck: "Duel Decks", funny: "Humor (Un-)", starter: "Iniciación", box: "Caja",
    promo: "Promocional", token: "Fichas", memorabilia: "Memorabilia", eternal: "Eterno", spellbook: "Signature Spellbook",
    from_the_vault: "From the Vault", premium_deck: "Premium Deck", masterpiece: "Obras maestras", arsenal: "Arsenal",
    planechase: "Planechase", archenemy: "Archenemy", alchemy: "Alquimia", treasure_chest: "Treasure Chest",
    minigame: "Minijuego", vanguard: "Vanguard",
  }

  // Tipos principales para los chips del filtro: [español, inglés]
  M.tipos = [
    ["Criatura", "Creature"], ["Instantáneo", "Instant"], ["Conjuro", "Sorcery"], ["Encantamiento", "Enchantment"],
    ["Artefacto", "Artifact"], ["Tierra", "Land"], ["Planeswalker", "Planeswalker"], ["Batalla", "Battle"],
  ]
  M.supertipos = [["Legendaria", "Legendary"], ["Básica", "Basic"], ["Nevada", "Snow"], ["Parentela", "Kindred"]]

  // Español → inglés para tipos y subtipos (búsqueda "t:" y texto libre).
  M.tiposES = {
    criatura: "creature", criaturas: "creature", instantaneo: "instant", instantaneos: "instant", instantanea: "instant",
    conjuro: "sorcery", conjuros: "sorcery", hechiceria: "sorcery", encantamiento: "enchantment", encantamientos: "enchantment",
    artefacto: "artifact", artefactos: "artifact", tierra: "land", tierras: "land", batalla: "battle", batallas: "battle",
    legendario: "legendary", legendaria: "legendary", legendarias: "legendary", legendarios: "legendary", leyenda: "legendary",
    basica: "basic", basico: "basic", basicas: "basic", nevada: "snow", nevado: "snow", parentela: "kindred", tribal: "tribal",
    ficha: "token", fichas: "token", emblema: "emblem",
    aura: "aura", equipo: "equipment", vehiculo: "vehicle", saga: "saga", aventura: "adventure", clase: "class",
    leccion: "lesson", trampa: "trap", arcano: "arcane", santuario: "shrine", maldicion: "curse", rol: "role",
    caso: "case", habitacion: "room", fortificacion: "fortification", tesoro: "treasure", comida: "food", pista: "clue",
    sangre: "blood", mapa: "map", incubadora: "incubator", poder: "powerstone",
    llanura: "plains", llanuras: "plains", isla: "island", islas: "island", pantano: "swamp", pantanos: "swamp",
    montana: "mountain", montanas: "mountain", bosque: "forest", bosques: "forest", desierto: "desert", puerta: "gate",
    cueva: "cave", esfera: "sphere", guarida: "lair", mina: "mine", torre: "tower",
    humano: "human", humanos: "human", guerrero: "warrior", guerreros: "warrior", mago: "wizard", magos: "wizard",
    clerigo: "cleric", clerigos: "cleric", picaro: "rogue", picaros: "rogue", soldado: "soldier", soldados: "soldier",
    caballero: "knight", caballeros: "knight", bestia: "beast", bestias: "beast", espiritu: "spirit", espiritus: "spirit",
    angel: "angel", angeles: "angel", demonio: "demon", demonios: "demon", diablo: "devil", diablillo: "imp",
    dragon: "dragon", dragones: "dragon", elfo: "elf", elfos: "elf", trasgo: "goblin", trasgos: "goblin", duende: "goblin",
    hada: "faerie", hadas: "faerie", zombi: "zombie", zombis: "zombie", zombie: "zombie", vampiro: "vampire", vampiros: "vampire",
    triton: "merfolk", tritones: "merfolk", sirena: "siren", hombrelobo: "werewolf", licantropo: "werewolf",
    gato: "cat", gatos: "cat", felino: "cat", perro: "dog", perros: "dog", sabueso: "hound", ave: "bird", aves: "bird",
    pajaro: "bird", insecto: "insect", insectos: "insect", arana: "spider", aranas: "spider", serpiente: "snake",
    serpientes: "snake", sierpe: "serpent", lobo: "wolf", lobos: "wolf", oso: "bear", osos: "bear", rata: "rat",
    ratas: "rat", ardilla: "squirrel", ardillas: "squirrel", conejo: "rabbit", raton: "mouse", zorro: "fox",
    simio: "ape", mono: "monkey", dinosaurio: "dinosaur", dinosaurios: "dinosaur", pirata: "pirate", piratas: "pirate",
    arboreo: "treefolk", arboreos: "treefolk", gigante: "giant", gigantes: "giant", enano: "dwarf", enanos: "dwarf",
    constructo: "construct", constructos: "construct", golem: "golem", hidra: "hydra", esfinge: "sphinx",
    leviatan: "leviathan", kraken: "kraken", cambiaformas: "shapeshifter", chaman: "shaman", chamanes: "shaman",
    druida: "druid", druidas: "druid", monje: "monk", monjes: "monk", asesino: "assassin", artifice: "artificer",
    consejero: "advisor", noble: "noble", campesino: "peasant", ciudadano: "citizen", explorador: "scout",
    exploradores: "scout", ninja: "ninja", samurai: "samurai", murcielago: "bat", murcielagos: "bat", pez: "fish",
    peces: "fish", cangrejo: "crab", pulpo: "octopus", horror: "horror", horrores: "horror", elemental: "elemental",
    elementales: "elemental", ilusion: "illusion", fragmentado: "sliver", fragmentados: "sliver", esqueleto: "skeleton",
    esqueletos: "skeleton", sombra: "shade", gorgona: "gorgon", minotauro: "minotaur", centauro: "centaur",
    satiro: "satyr", ogro: "ogre", ogros: "ogre", troll: "troll", orco: "orc", orcos: "orc", leonino: "leonin",
    fenix: "phoenix", grifo: "griffin", pegaso: "pegasus", unicornio: "unicorn", elefante: "elephant",
    rinoceronte: "rhino", jabali: "boar", buey: "ox", caballo: "horse", alce: "elk", ciervo: "elk", hongo: "fungus",
    hongos: "fungus", planta: "plant", plantas: "plant", muro: "wall", muros: "wall", avatar: "avatar", dios: "god",
    dioses: "god", semidios: "demigod", arconte: "archon", genio: "djinn", brujo: "warlock", bruja: "warlock",
    bardo: "bard", mercenario: "mercenary", barbaro: "barbarian", arquero: "archer", ingeniero: "artificer",
    gremlin: "gremlin", tiburon: "shark", ballena: "whale", tortuga: "turtle", lagarto: "lizard", salamandra: "salamander",
    rana: "frog", sapo: "frog", nutria: "otter", tejon: "badger", mapache: "raccoon", erizo: "hedgehog",
    escorpion: "scorpion", gusano: "worm", sanguijuela: "leech", babosa: "slug", limo: "ooze", cieno: "ooze",
    sombras: "shade", fantasma: "spirit", espectro: "specter", gul: "ghoul", momia: "mummy", vedalken: "vedalken",
    kor: "kor", eldrazi: "eldrazi", pirexiano: "phyrexian", pirexianos: "phyrexian", robot: "robot", droide: "droid",
    alienigena: "alien", detective: "detective", juez: "judge", soldado_: "soldier",
  }

  // Habilidades (palabras clave de Scryfall en inglés) → nombre en español.
  M.claves = {
    "Flying": "Vuela", "First strike": "Dañar primero", "Double strike": "Dañar dos veces", "Deathtouch": "Toque mortal",
    "Lifelink": "Vínculo vital", "Haste": "Prisa", "Reach": "Alcance", "Trample": "Arrollar", "Vigilance": "Vigilancia",
    "Flash": "Destello", "Hexproof": "Antimaleficio", "Indestructible": "Indestructible", "Menace": "Amenaza",
    "Defender": "Defensor", "Ward": "Custodia", "Protection": "Protección", "Shroud": "Velo", "Fear": "Miedo",
    "Intimidate": "Intimidar", "Prowess": "Destreza", "Scry": "Adivinar", "Surveil": "Vigilar", "Mill": "Moler",
    "Equip": "Equipar", "Enchant": "Encantar", "Cycling": "Ciclo", "Kicker": "Estímulo", "Flashback": "Retrospectiva",
    "Convoke": "Convocar", "Cascade": "Cascada", "Landfall": "Aterrizaje", "Proliferate": "Proliferar",
    "Investigate": "Investigar", "Explore": "Explorar", "Fight": "Pelear", "Transform": "Transformar",
    "Morph": "Metamorfosis", "Delve": "Excavar", "Affinity": "Afinidad", "Storm": "Tormenta", "Dredge": "Dragar",
    "Persist": "Persistir", "Undying": "Inmortal", "Evolve": "Evolucionar", "Exalted": "Exaltado", "Infect": "Infectar",
    "Toxic": "Tóxico", "Wither": "Marchitar", "Annihilator": "Aniquilador", "Living weapon": "Arma viviente",
    "Crew": "Tripular", "Changeling": "Cambiaformas", "Bestow": "Otorgar", "Devour": "Devorar", "Echo": "Eco",
    "Madness": "Locura", "Suspend": "Suspender", "Unearth": "Desenterrar", "Embalm": "Embalsamar",
    "Eternalize": "Eternizar", "Exploit": "Explotar", "Escape": "Escapar", "Foretell": "Predecir",
    "Disturb": "Perturbar", "Daybound": "Diurno", "Nightbound": "Nocturno", "Training": "Entrenamiento",
    "Mentor": "Mentor", "Riot": "Disturbio", "Adapt": "Adaptar", "Amass": "Amasar", "Raid": "Incursión",
    "Revolt": "Rebelión", "Metalcraft": "Metalurgia", "Threshold": "Umbral", "Heroic": "Heroico",
    "Constellation": "Constelación", "Domain": "Dominio", "Battalion": "Batallón", "Celebration": "Celebración",
    "Discover": "Descubrir", "Incubate": "Incubar", "Ninjutsu": "Ninjutsu", "Bushido": "Bushido",
    "Food": "Comida", "Treasure": "Tesoro", "Clue": "Pista", "Fabricate": "Fabricar", "Partner": "Compañero",
    "Hideaway": "Escondite", "Rebound": "Rebote", "Buyback": "Recompra", "Entwine": "Entrelazar",
    "Overload": "Sobrecarga", "Miracle": "Milagro", "Monstrosity": "Monstruosidad", "Populate": "Poblar",
    "Scavenge": "Hurgar", "Unleash": "Desencadenar", "Extort": "Extorsionar", "Cipher": "Cifrar",
    "Outlast": "Perseverar", "Prowl": "Merodear", "Vanishing": "Desvanecerse", "Fading": "Desvanecimiento",
    "Shadow": "Sombra", "Horsemanship": "Equitación", "Flanking": "Flanquear", "Rampage": "Desenfreno",
    "Banding": "Agrupar", "Landwalk": "Cruzar tierras", "Islandwalk": "Cruzar islas", "Swampwalk": "Cruzar pantanos",
    "Forestwalk": "Cruzar bosques", "Mountainwalk": "Cruzar montañas", "Plainswalk": "Cruzar llanuras",
    "Venture into the dungeon": "Aventurarse en la mazmorra", "Connive": "Conspirar", "Casualty": "Baja",
    "Blitz": "Embestida", "Ravenous": "Voraz", "Squad": "Escuadra", "Backup": "Refuerzo", "Offspring": "Descendencia",
    "Forage": "Forrajear", "Gift": "Regalo", "Plot": "Tramar", "Disguise": "Disfraz", "Cloak": "Encubrir",
    "Collect evidence": "Reunir pruebas", "Suspect": "Sospechoso", "Craft": "Fabricar", "Bargain": "Negociar",
    "Role": "Rol", "Manifest": "Manifestar", "Manifest dread": "Manifestar el pavor", "Impending": "Inminente",
    "Eerie": "Inquietante", "Survival": "Supervivencia", "Exhaust": "Agotar", "Max speed": "Velocidad máxima",
    "Start your engines!": "¡Arranquen motores!", "Mobilize": "Movilizar", "Endure": "Aguantar", "Renew": "Renovar",
    "Harmonize": "Armonizar", "Flurry": "Ráfaga", "Earthbend": "Tierracontrol", "Waterbend": "Aguacontrol",
    "Firebending": "Fuegocontrol", "Airbend": "Airecontrol",
  }
  // y al revés: español normalizado → inglés (para "k:vuela", "k:volar", etc.)
  M.clavesES = {
    vuela: "flying", volar: "flying", vuelo: "flying", volador: "flying", voladora: "flying",
    arrolla: "trample", arrollar: "trample", toquemortal: "deathtouch", vinculovital: "lifelink",
    danarprimero: "first strike", danardosveces: "double strike", prisa: "haste", alcance: "reach",
    vigilancia: "vigilance", destello: "flash", antimaleficio: "hexproof", amenaza: "menace", defensor: "defender",
    custodia: "ward", proteccion: "protection", velo: "shroud", adivina: "scry", adivinar: "scry", vigila: "surveil",
    muele: "mill", moler: "mill", equipar: "equip", ciclo: "cycling", estimulo: "kicker", retrospectiva: "flashback",
    pelea: "fight", pelear: "fight", lucha: "fight", luchar: "fight",
  }
  ;(function () {
    function n(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "") }
    for (var en in M.claves) M.clavesES[n(M.claves[en])] = en.toLowerCase()
  })()

  // Nombres de combinaciones de colores (gremios, fragmentos, cuñas, colegios, familias)
  M.combinaciones = {
    blanco: "W", blanca: "W", blancos: "W", blancas: "W", azul: "U", azules: "U", negro: "B", negra: "B", negros: "B",
    negras: "B", rojo: "R", roja: "R", rojos: "R", rojas: "R", verde: "G", verdes: "G",
    white: "W", blue: "U", black: "B", red: "R", green: "G",
    azorius: "WU", dimir: "UB", rakdos: "BR", gruul: "RG", selesnya: "GW", orzhov: "WB", izzet: "UR", golgari: "BG",
    boros: "RW", simic: "GU", bant: "GWU", esper: "WUB", grixis: "UBR", jund: "BRG", naya: "RGW", abzan: "WBG",
    jeskai: "URW", sultai: "BGU", mardu: "RWB", temur: "GUR", silverquill: "WB", prismari: "UR", witherbloom: "BG",
    lorehold: "RW", quandrix: "GU", obscura: "WUB", maestros: "UBR", riveteers: "BRG", cabaretti: "RGW", brokers: "GWU",
    wubrg: "WUBRG", cincocolores: "WUBRG", todos: "WUBRG", "5c": "WUBRG",
  }

  M.formatoAlias = {
    estandar: "standard", standard: "standard", std: "standard", pioneer: "pioneer", pionero: "pioneer",
    modern: "modern", moderno: "modern", legacy: "legacy", legado: "legacy", vintage: "vintage", clasico: "vintage",
    commander: "commander", edh: "commander", comandante: "commander", cmdr: "commander", pauper: "pauper",
    brawl: "brawl", historic: "historic", historico: "historic", timeless: "timeless", alchemy: "alchemy",
    alquimia: "alchemy", explorer: "explorer", explorador: "explorer", oathbreaker: "oathbreaker", penny: "penny",
    duel: "duel", duelcommander: "duel", pdh: "paupercommander", paupercommander: "paupercommander", predh: "predh",
    premodern: "premodern", premoderno: "premodern", oldschool: "oldschool", gladiator: "gladiator", gladiador: "gladiator",
    future: "future", futuro: "future", standardbrawl: "standardbrawl",
  }

  M.rarezaAlias = {
    c: "c", comun: "c", comunes: "c", common: "c", u: "u", i: "u", infrecuente: "u", infrecuentes: "u", uncommon: "u",
    pococomun: "u", r: "r", rara: "r", raras: "r", rare: "r", m: "m", mitica: "m", miticas: "m", mythic: "m",
    mitico: "m", s: "s", especial: "s", special: "s", bonus: "s",
  }

  M.idiomaAlias = {
    en: "en", ingles: "en", english: "en", es: "es", espanol: "es", castellano: "es", spanish: "es", sp: "es",
    ja: "ja", jp: "ja", japones: "ja", japanese: "ja", fr: "fr", frances: "fr", french: "fr", de: "de", aleman: "de",
    german: "de", it: "it", italiano: "it", italian: "it", pt: "pt", portugues: "pt", portuguese: "pt", ru: "ru",
    ruso: "ru", russian: "ru", ko: "ko", coreano: "ko", korean: "ko", zhs: "zhs", zht: "zht", chino: "zhs", chinese: "zhs",
  }

  M.bordeAlias = { negro: "black", black: "black", blanco: "white", white: "white", sinborde: "borderless", sinbordes: "borderless", borderless: "borderless", plata: "silver", silver: "silver", dorado: "gold", gold: "gold" }

  // "es:" / "is:" — características especiales
  M.esAlias = {
    foil: "foil", brillante: "foil", nonfoil: "nonfoil", normal: "nonfoil", nofoil: "nonfoil", etched: "etched", grabado: "etched",
    legendaria: "legendary", legendario: "legendary", legendary: "legendary", leyenda: "legendary",
    comandante: "commander", commander: "commander", general: "commander",
    reservada: "reserved", reserved: "reserved", listareservada: "reserved", rl: "reserved",
    reimpresion: "reprint", reprint: "reprint", primera: "firstprint", firstprint: "firstprint",
    artecompleto: "fullart", fullart: "fullart", sinbordes: "borderless", borderless: "borderless",
    showcase: "showcase", escaparate: "showcase", arteextendido: "extendedart", extendedart: "extendedart",
    sintexto: "textless", textless: "textless", promo: "promo", promocional: "promo",
    gamechanger: "gamechanger", gc: "gamechanger", variacion: "variation", variation: "variation",
    doblecara: "dfc", dfc: "dfc", transformable: "dfc", transform: "dfc", mdfc: "mdfc", modal: "mdfc",
    dividida: "split", split: "split", aventura: "adventure", adventure: "adventure",
    hechizo: "spell", spell: "spell", permanente: "permanent", permanent: "permanent",
    historica: "historic", historic: "historic", vainilla: "vanilla", vanilla: "vanilla",
    multicolor: "multicolor", multi: "multicolor", dorada: "multicolor", monocolor: "monocolor", mono: "monocolor",
    incolora: "colorless", incoloro: "colorless", colorless: "colorless",
    ficha: "token", token: "token", basica: "basic", basic: "basic", tierrabasica: "basic",
  }

  // Etiquetas para los chips de "características especiales"
  M.especiales = [
    ["legendary", "Legendaria"], ["commander", "Puede ser comandante"], ["gamechanger", "Game Changer"],
    ["reserved", "Lista reservada"], ["fullart", "Arte completo"], ["borderless", "Sin bordes"],
    ["showcase", "Showcase"], ["extendedart", "Arte extendido"], ["promo", "Promocional"],
    ["dfc", "Doble cara"], ["vanilla", "Vainilla (sin texto)"], ["token", "Ficha"], ["basic", "Tierra básica"],
    ["firstprint", "Primera impresión"], ["reprint", "Reimpresión"],
  ]

  M.marcos = { "1993": "Clásico (1993)", "1997": "Clásico (1997)", "2003": "Moderno (2003)", "2015": "Actual (2015)", future: "Futurista" }

  // Palabras vacías: no cuentan como coincidencia por sí solas
  M.vacias = [
    "de", "del", "la", "las", "el", "los", "y", "e", "o", "u", "a", "al", "en", "un", "una", "unos", "unas", "con",
    "por", "para", "su", "sus", "se", "lo", "le", "les", "que", "the", "of", "an", "and", "to", "in", "on",
    "for", "with", "from", "at", "by", "or",
  ]

  // Búsqueda por efecto: palabras que usan los jugadores → frases del texto de reglas (español e inglés).
  // Escribir "contrahechizo", "tutor" o "rampa" encuentra cartas por lo que hacen, aunque el nombre no coincida.
  M.conceptos = [
    {
      etiqueta: "contrarrestan hechizos",
      claves: ["contrahechizo", "contrahechizos", "counterspell", "counterspells", "contrarrestar", "contrarresta", "contrarrestan"],
      frases: ["contrarresta el hechizo", "contrarresta ese hechizo", "contrarresta la habilidad", "contrarresta el siguiente", "counter target", "counter that spell", "counter it"],
    },
    {
      etiqueta: "buscan cartas en tu biblioteca",
      claves: ["tutor", "tutores", "tutorear", "tutear"],
      frases: ["busca en tu biblioteca una carta", "busca en tu biblioteca hasta", "search your library for a card", "search your library for an", "search your library for up to"],
    },
    {
      etiqueta: "aceleran tu maná con tierras",
      claves: ["rampa", "ramp", "rampeo", "rampear", "aceleracion", "acelerar mana", "aceleracion de mana"],
      frases: ["carta de tierra basica", "cartas de tierra basica", "basic land card", "search your library for a land", "search your library for up to two land", "tierra adicional", "additional land"],
    },
    {
      etiqueta: "destruyen o exilian una amenaza",
      claves: ["removal", "remocion", "remociones", "remover", "eliminacion", "matar criatura", "kill spell", "quitar criatura"],
      frases: ["destruye la criatura objetivo", "exilia la criatura objetivo", "destroy target creature", "exile target creature", "destruye el permanente objetivo", "exilia el permanente objetivo", "destroy target nonland permanent", "exile target nonland permanent", "destroy target permanent", "exile target permanent"],
    },
    {
      etiqueta: "limpian la mesa",
      claves: ["limpiamesa", "limpiamesas", "limpia mesa", "barrida", "barridas", "wrath", "boardwipe", "board wipe", "sweeper"],
      frases: ["destruye todas las criaturas", "exilia todas las criaturas", "destruye todos los permanentes", "destroy all creatures", "exile all creatures", "destroy all nonland permanents", "dano a cada criatura", "damage to each creature"],
    },
    {
      etiqueta: "te hacen robar cartas",
      claves: ["robo", "robar cartas", "robo de cartas", "card draw", "ventaja de cartas", "card advantage"],
      frases: ["roba una carta", "roba dos cartas", "roba tres cartas", "roba x cartas", "roba esa cantidad", "draw a card", "draw two cards", "draw three cards", "draw x cards", "draws a card", "draw cards equal"],
    },
    {
      etiqueta: "regresan criaturas del cementerio al campo de batalla",
      claves: ["reanimar", "reanimacion", "reanimator", "reanimate", "revivir", "resucitar"],
      frases: ["cementerio al campo de batalla", "cementerio en el campo de batalla", "graveyard to the battlefield", "graveyard onto the battlefield"],
    },
    {
      etiqueta: "hacen daño directo",
      claves: ["burn", "quemar", "quemazon", "dano directo", "danodirecto"],
      frases: ["dano a cualquier objetivo", "damage to any target", "dano al jugador objetivo", "damage to target player", "dano a cada oponente", "damage to each opponent"],
    },
    {
      etiqueta: "mandan cartas de la biblioteca al cementerio",
      claves: ["mill", "milear", "molienda", "moler", "automill", "self mill"],
      frases: ["muele", "mills", "mill a", "mill two", "mill three", "mill four", "mill five", "mill x", "mill that many", "cartas de su biblioteca en su cementerio", "cartas de tu biblioteca en tu cementerio", "of their library into their graveyard", "of your library into your graveyard"],
    },
  ]

  // Jerga de los jugadores que no sale impresa en las cartas: ayuda a saber en qué idioma buscan.
  M.jergaES =
    "contrahechizo contrahechizos contrarrestar contrarresta contrarrestan tutores tutorear tutear rampa rampeo rampear " +
    "aceleracion acelerar remocion remociones remover eliminacion matar quitar limpiamesa limpiamesas limpia mesa barrida " +
    "barridas robo robar ventaja cartas carta reanimar reanimacion revivir resucitar quemar quemazon dano directo milear " +
    "molienda moler mazo mazos comandante tierras hechizos criaturas ficha fichas barata baratas brillante"
  M.jergaEN =
    "counterspell counterspells counter tutor ramp removal kill spell wrath boardwipe board wipe sweeper card cards draw " +
    "advantage reanimator reanimate burn mill automill self deck decks commander lands spells creatures token tokens foil " +
    // se escriben igual en español: con ellas solas no basta para decir que buscan en español
    "andromeda ante aurora azur brutal canon drone honor lava materia mortal multicolor mysidia post rival solo vapor vital"

  window.AC_MTG = M
})()
