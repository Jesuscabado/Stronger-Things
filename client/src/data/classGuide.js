/**
 * Guía de clases de D&D 5e (reglas 2014), redactada con texto propio.
 * Las claves coinciden con `charClass` del personaje (en inglés).
 *
 * Campos de cada clase:
 *   tagline  — una frase que resume la clase
 *   hitDie   — dado de golpe
 *   key      — atributos clave
 *   role     — papel en el grupo
 *   combat   — [{ name, text }] qué puede hacer en combate (nv = nivel al que se obtiene)
 *   roleplay — consejos para interpretarla
 *   tactics  — consejos tácticos
 */

/** Qué puedes hacer en tu turno (común a todas las clases). */
export const BASIC_COMBAT = {
    turn: [
        ["Movimiento", "Te mueves hasta tu velocidad. Puedes repartirlo antes y después de actuar."],
        ["Acción", "Una por turno: Atacar, lanzar un conjuro, Correr, Destrabarse, Esquivar, Ayudar, Esconderse, Preparar o Usar un objeto."],
        ["Acción adicional", "Solo si una capacidad o conjuro te la da (p. ej. Furia, Marca del cazador). No es automática."],
        ["Reacción", "Una por ronda, fuera de tu turno: ataque de oportunidad, Escudo, Desviar proyectiles…"],
        ["Interacción con un objeto", "Una gratis por turno: desenvainar un arma, abrir una puerta, recoger algo."]
    ],
    actions: [
        ["Atacar", "Haces un ataque con arma (más si tienes Ataque adicional)."],
        ["Lanzar un conjuro", "La mayoría de conjuros tardan una acción. Los de acción adicional pueden sumarse a tu acción, pero con un límite: si lanzas un conjuro como acción adicional, el resto del turno solo puedes lanzar un truco."],
        ["Correr", "Duplicas tu movimiento este turno."],
        ["Destrabarse", "Tu movimiento no provoca ataques de oportunidad este turno."],
        ["Esquivar", "Los ataques contra ti tienen desventaja hasta tu próximo turno (si ves al atacante)."],
        ["Ayudar", "Das ventaja a un aliado en su próxima prueba o ataque contra un enemigo cercano."],
        ["Esconderse", "Prueba de Sigilo para pasar desapercibido."],
        ["Preparar", "Eliges un desencadenante y una acción; la ejecutas con tu reacción cuando ocurra."]
    ]
};

export const CLASS_GUIDE = {
    Barbarian: {
        tagline: "Furia primitiva: aguanta golpes y los devuelve más fuertes.",
        hitDie: "d12", key: "Fuerza y Constitución", role: "Defensor y daño cuerpo a cuerpo",
        combat: [
            { name: "Furia (acción adicional)", text: "Ventaja en pruebas y salvaciones de Fuerza, daño extra cuerpo a cuerpo con Fuerza y resistencia al daño contundente, cortante y perforante. Se acaba si no atacas ni recibes daño." },
            { name: "Defensa sin armadura", text: "Sin armadura, tu CA es 10 + Des + Con. Puedes llevar escudo." },
            { name: "Ataque temerario (nv 2)", text: "Ventaja en tus ataques de Fuerza este turno, pero los enemigos tienen ventaja contra ti hasta tu próximo turno." },
            { name: "Sentido del peligro (nv 2)", text: "Ventaja en salvaciones de Destreza contra efectos que puedas ver, como bolas de fuego." },
            { name: "Ataque adicional (nv 5)", text: "Dos ataques al usar la acción de Atacar." }
        ],
        roleplay: [
            "Decide de dónde viene tu furia: dolor, honor, un animal espiritual, una promesa rota. Úsalo para dar color a las escenas.",
            "No tienes por qué ser un bruto sin cerebro. Un bárbaro curioso y sensible rompe el tópico y resulta memorable.",
            "Piensa cómo se ve tu personaje cuando está calmado, para que el contraste con la furia se note."
        ],
        tactics: [
            "Protege a los frágiles colocándote entre ellos y el enemigo.",
            "La furia es limitada por descanso largo: no la gastes en combates fáciles.",
            "Cuidado con el Ataque temerario si hay muchos enemigos pendientes de ti."
        ]
    },
    Bard: {
        tagline: "Magia y carisma: apoya al grupo y domina cualquier escena social.",
        hitDie: "d8", key: "Carisma", role: "Apoyo, control y cara del grupo",
        combat: [
            { name: "Inspiración de bardo (acción adicional)", text: "Un aliado a 60 pies que te oiga recibe un dado que puede sumar a una prueba, ataque o salvación en los próximos 10 minutos." },
            { name: "Conjuros de control y apoyo", text: "Dormir, Hechizar persona o Palabra curativa cambian el combate sin necesidad de pegar." },
            { name: "Burla despiadada (truco)", text: "Daño psíquico a distancia y desventaja en el siguiente ataque del objetivo." },
            { name: "Polifacético (nv 2)", text: "Sumas la mitad de tu competencia a las pruebas en las que no eres competente." },
            { name: "Palabra curativa (acción adicional)", text: "Cura a distancia sin gastar tu acción: ideal para levantar a un aliado caído." }
        ],
        roleplay: [
            "Elige una forma de arte (canción, poesía, teatro, baile) y úsala de verdad en las escenas.",
            "Tienes historias, rumores y contactos: inventa a quién conoces en cada ciudad.",
            "Tu personaje cuenta lo que vive; deja que el narrador y los demás vean cómo lo adorna."
        ],
        tactics: [
            "Reparte la Inspiración antes de que haga falta, no cuando el dado ya está echado.",
            "Mantente detrás del frente y usa los conjuros de acción adicional para no perder acciones.",
            "Guarda espacios de conjuro para emergencias."
        ]
    },
    Cleric: {
        tagline: "Voluntad divina: sana, protege y castiga a los enemigos de tu fe.",
        hitDie: "d8", key: "Sabiduría", role: "Curación, apoyo y defensa",
        combat: [
            { name: "Conjuros preparados", text: "Eliges cada día qué conjuros preparar de toda la lista de clérigo. La versatilidad es tu fuerza." },
            { name: "Curar heridas y Palabra curativa", text: "Levanta a aliados caídos. La Palabra curativa usa acción adicional y puedes combinarla con un truco." },
            { name: "Canalizar divinidad (nv 2)", text: "Expulsar muertos vivientes y una capacidad de tu dominio, una vez por descanso corto." },
            { name: "Armas espirituales y Guardianes espirituales", text: "Conjuros que dañan o protegen sin gastar tu movimiento ni exponerte." },
            { name: "Llama sagrada (truco)", text: "Daño radiante a distancia que ignora la cobertura." }
        ],
        roleplay: [
            "Define tu deidad y qué significa para ti. Un clérigo con dudas o con fe fanática da juego distinto.",
            "Tu dominio condiciona tu estilo: vida, guerra, conocimiento, luz, engaño…",
            "Rezar, bendecir y consolar son escenas que solo tú puedes dar."
        ],
        tactics: [
            "Curar a quien ya está en pie suele rendir menos que evitar el daño o levantar a un caído.",
            "Algunos dominios permiten armadura pesada: puedes ir al frente.",
            "Evita concentrarte en varios conjuros a la vez: solo se mantiene uno."
        ]
    },
    Druid: {
        tagline: "Naturaleza viva: transforma tu cuerpo y controla el campo de batalla.",
        hitDie: "d8", key: "Sabiduría", role: "Control, apoyo y combate transformado",
        combat: [
            { name: "Forma salvaje (nv 2)", text: "Te conviertes en una bestia que has visto. Sus puntos de golpe se suman a los tuyos y, al llegar a 0, vuelves a tu forma con el daño sobrante." },
            { name: "Conjuros de control", text: "Enredar, Crecimiento de espinas o Viento muro condicionan dónde pueden moverse los enemigos." },
            { name: "Llamar al rayo y Convocar animales", text: "Daño o refuerzos sin quedar a su alcance." },
            { name: "Tradición druídica", text: "El círculo que elijas decide si eres más cambiaformas, lanzador o curandero." },
            { name: "Prohibido el metal", text: "Por tradición los druidas no usan armaduras ni escudos de metal. Es una norma de ambientación que tu mesa puede relajar." }
        ],
        roleplay: [
            "Tu relación con la naturaleza es lo más importante: ¿protegerla, comprenderla, vengarla?",
            "Habla de ciclos, estaciones y animales. Tu manera de ver una ciudad es otra.",
            "Elige formas animales que tengan significado para tu personaje."
        ],
        tactics: [
            "La forma salvaje es una segunda barra de vida: úsala para explorar o para recibir golpes.",
            "En forma de bestia no puedes lanzar conjuros: decide antes de transformarte.",
            "Muchos conjuros requieren concentración; un golpe puede romperla."
        ]
    },
    Fighter: {
        tagline: "Maestro del combate: simple de jugar, muy difícil de superar.",
        hitDie: "d10", key: "Fuerza o Destreza", role: "Daño sostenido y frente de batalla",
        combat: [
            { name: "Tomar aliento (acción adicional)", text: "Recuperas 1d10 + tu nivel en puntos de golpe, una vez por descanso corto." },
            { name: "Estilo de combate", text: "Una especialidad permanente: arquería, defensa, duelo, armas a dos manos…" },
            { name: "Oleada de acción (nv 2)", text: "Una acción adicional completa este turno, una vez por descanso corto. Es tu mayor pico de daño." },
            { name: "Ataque adicional (nv 5)", text: "Dos ataques por acción de Atacar. Más adelante, hasta cuatro." },
            { name: "Indomable (nv 9)", text: "Repites una salvación fallida." }
        ],
        roleplay: [
            "Un soldado, un duelista o un mercenario cuentan historias distintas. Decide quién te entrenó.",
            "Tus aficiones, tus cicatrices y tu arma favorita dicen más que cualquier ficha.",
            "Aunque la clase sea sencilla, tu personaje puede ser complejo."
        ],
        tactics: [
            "Combina Oleada de acción con tus mejores ataques en el primer turno de un combate importante.",
            "Con armadura pesada y escudo eres el mejor tanque; con arco, el mejor francotirador.",
            "Aprovecha que recuperas recursos con descansos cortos."
        ]
    },
    Monk: {
        tagline: "Disciplina y velocidad: golpes rápidos y movilidad extrema.",
        hitDie: "d8", key: "Destreza y Sabiduría", role: "Movilidad y control individual",
        combat: [
            { name: "Artes marciales", text: "Usas Destreza para atacar y, tras Atacar, haces un golpe desarmado como acción adicional." },
            { name: "Ki (nv 2)", text: "Puntos que gastas en Ráfaga de golpes, Defensa paciente (Esquivar) y Paso del viento (Correr o Destrabarse), todo como acción adicional." },
            { name: "Desviar proyectiles (nv 3)", text: "Con tu reacción reduces el daño de un proyectil; si lo reduces a 0, puedes devolverlo." },
            { name: "Caída lenta (nv 4)", text: "Reduces el daño por caída." },
            { name: "Golpe aturdidor (nv 5)", text: "Gastas ki al acertar para dejar aturdido al enemigo si falla una salvación de Constitución." }
        ],
        roleplay: [
            "Piensa en tu monasterio, tu maestro y las reglas que seguías. Romperlas da buenos conflictos.",
            "Un monje puede ser sereno, rebelde, fanático o simplemente un atleta con disciplina.",
            "Tu cuerpo es tu herramienta: describe cómo te mueves."
        ],
        tactics: [
            "Tu ki es corto: gástalo en lo que más importa (Golpe aturdidor sobre enemigos peligrosos).",
            "Puedes colarte tras las líneas y golpear a los lanzadores.",
            "Sin armadura, tu CA depende de Destreza y Sabiduría: no los descuides."
        ]
    },
    Paladin: {
        tagline: "Juramento sagrado: guerrero santo con castigos divinos y auras protectoras.",
        hitDie: "d10", key: "Fuerza y Carisma", role: "Defensor, daño explosivo y apoyo",
        combat: [
            { name: "Sentido divino", text: "Detectas celestiales, infernales y muertos vivientes cercanos (usos limitados por día)." },
            { name: "Imposición de manos", text: "Una reserva de curación igual a tu nivel × 5 que repartes con un toque." },
            { name: "Castigo divino (nv 2)", text: "Al acertar, gastas un espacio de conjuro para añadir daño radiante (2d8 con espacio de nivel 1, más con niveles superiores). Si es crítico, se duplica." },
            { name: "Aura de protección (nv 6)", text: "Tú y los aliados cercanos sumáis tu modificador de Carisma a las salvaciones." },
            { name: "Ataque adicional (nv 5)", text: "Dos ataques por acción de Atacar." }
        ],
        roleplay: [
            "Tu juramento es tu brújula. Decide qué crees y qué situaciones te pondrían a prueba.",
            "No tienes que ser ingenuo ni perfecto: la tensión entre ideal y realidad da historias muy buenas.",
            "Un paladín es un símbolo: cómo trata a los débiles define su reputación."
        ],
        tactics: [
            "Reserva Castigo divino para críticos y para el golpe decisivo.",
            "Mantente cerca de los aliados para que se beneficien del aura.",
            "Gasta espacios con cabeza: son también tu magia y tu curación."
        ]
    },
    Ranger: {
        tagline: "Explorador y cazador: precisión a distancia y dominio del terreno.",
        hitDie: "d10", key: "Destreza y Sabiduría", role: "Daño a distancia, rastreo y exploración",
        combat: [
            { name: "Marca del cazador (acción adicional)", text: "Daño extra contra un objetivo marcado y ventaja para seguirlo. Pasa a otro si cae." },
            { name: "Estilo de combate (nv 2)", text: "Arquería, defensa, duelo o combate con dos armas." },
            { name: "Conjuros (nv 2)", text: "Magia de apoyo y exploración: Cura heridas, Hablar con animales, Alarma." },
            { name: "Ataque adicional (nv 5)", text: "Dos ataques por acción de Atacar." },
            { name: "Enemigo predilecto y Explorador nato", text: "Ventajas al rastrear, viajar y moverse por ciertos terrenos y criaturas." }
        ],
        roleplay: [
            "Un explorador conoce un territorio mejor que nadie: decide cuál es y quién vive en él.",
            "Hablas poco, observas mucho. Eres quien detecta las huellas, el humo o el silencio sospechoso.",
            "Un compañero animal o un enemigo personal le da muchísimo sabor al personaje."
        ],
        tactics: [
            "Ataca a distancia siempre que puedas y busca cobertura.",
            "En exploración eres vital: usa tu ventaja en rastreo y supervivencia.",
            "Marca al objetivo más peligroso o al que tenga menos vida."
        ]
    },
    Rogue: {
        tagline: "Sigilo y precisión: un golpe bien colocado vale por varios.",
        hitDie: "d8", key: "Destreza", role: "Daño concentrado, sigilo y habilidades",
        combat: [
            { name: "Ataque furtivo", text: "Una vez por turno, daño extra si tienes ventaja o hay un aliado a 5 pies del objetivo (con arma sutil o a distancia). Crece con el nivel." },
            { name: "Pericia", text: "Doblas tu bonificador de competencia en dos habilidades." },
            { name: "Acción astuta (nv 2)", text: "Como acción adicional puedes Correr, Destrabarte o Esconderte." },
            { name: "Esquiva asombrosa (nv 5)", text: "Con tu reacción reduces a la mitad el daño de un ataque que veas." },
            { name: "Evasión (nv 7)", text: "Si superas una salvación de Destreza, no recibes daño; si fallas, recibes la mitad." }
        ],
        roleplay: [
            "Un pícaro no tiene por qué ser un ladrón: espía, estafador, cazador de recompensas, investigador.",
            "Tienes un pasado de calle, gremios o favores pendientes; deja pistas sobre ellos.",
            "Tu personaje rara vez da la cara: usa disfraces, alias y mentiras creíbles."
        ],
        tactics: [
            "Intenta lograr ventaja (escondiéndote, con ayuda de un aliado) o ponte junto a un compañero para activar el Ataque furtivo.",
            "Destrabarte y escapar con Acción astuta te hace difícil de atrapar.",
            "Fuera de combate eres el especialista en cerraduras, trampas y sigilo."
        ]
    },
    Sorcerer: {
        tagline: "Magia innata: pocos conjuros, pero moldeables a tu voluntad.",
        hitDie: "d6", key: "Carisma", role: "Daño mágico y flexibilidad",
        combat: [
            { name: "Conjuros conocidos", text: "Sabes pocos conjuros y no cambias de lista fácilmente: elígelos con cuidado." },
            { name: "Puntos de hechicería (nv 2)", text: "Los conviertes en espacios de conjuro y al revés." },
            { name: "Metamagia (nv 3)", text: "Modificas conjuros: Potenciado, Rápido (lanzar como acción adicional), Gemelo, Cuidadoso…" },
            { name: "Origen hechicero", text: "Linaje dracónico, magia salvaje u otros: define tu estilo y tus capacidades extra." },
            { name: "Trucos", text: "Siempre tienes daño a distancia gratis." }
        ],
        roleplay: [
            "Tu magia nació contigo: ¿cuándo se manifestó? ¿Te asusta, te enorgullece, la ocultas?",
            "Tu poder tiene un origen (un dragón, el caos, un pacto familiar) que puede reaparecer en la historia.",
            "Los demás te miran con admiración o con miedo: decide cómo lo llevas."
        ],
        tactics: [
            "Tienes pocos puntos de golpe: mantente lejos y rodéate de tanques.",
            "Con Metamagia puedes ahorrar acciones o mejorar un conjuro clave.",
            "Gestiona tus espacios: no tienes tantos como un mago."
        ]
    },
    Warlock: {
        tagline: "Pacto con un poder oscuro: magia constante y recursos que vuelven rápido.",
        hitDie: "d8", key: "Carisma", role: "Daño a distancia constante",
        combat: [
            { name: "Magia de pacto", text: "Pocos espacios de conjuro, pero de nivel alto y se recuperan en descanso corto." },
            { name: "Descarga sobrenatural (truco)", text: "Rayos de fuerza a distancia que escalan con el nivel: la base de tu daño." },
            { name: "Maleficio", text: "Daño extra y desventaja en pruebas de un atributo del objetivo; pasa a otro si cae." },
            { name: "Invocaciones sobrenaturales (nv 2)", text: "Mejoras permanentes: Descarga repelente, Armadura de sombras, Visión del diablo…" },
            { name: "Patrón", text: "Tu patrón (feérico, infernal, Gran Antiguo…) te da conjuros y capacidades propias." }
        ],
        roleplay: [
            "Un pacto es un trato: decide qué ofreciste, qué te dio y qué te va a pedir.",
            "Tu patrón puede ser un aliado, un acreedor o una amenaza. Habla con el narrador de cómo aparece.",
            "Tu relación con el poder es personal y ambigua."
        ],
        tactics: [
            "Aprovecha los descansos cortos: son tu recarga.",
            "Descarga sobrenatural es tu acción por defecto; gasta los espacios en conjuros potentes.",
            "Vas ligero de defensas: mantente a distancia."
        ]
    },
    Wizard: {
        tagline: "Erudito del arte arcano: la lista de conjuros más amplia del juego.",
        hitDie: "d6", key: "Inteligencia", role: "Control, daño en área y utilidad",
        combat: [
            { name: "Libro de conjuros", text: "Copias conjuros nuevos y cada día preparas los que necesitas. Ten el libro a salvo." },
            { name: "Recuperación arcana (nv 1)", text: "Una vez al día, tras un descanso corto, recuperas espacios de conjuro." },
            { name: "Rituales", text: "Los conjuros con la etiqueta ritual no gastan espacio si tardas 10 minutos más." },
            { name: "Tradición arcana (nv 2)", text: "Evocación, abjuración, adivinación…: especializa tu magia." },
            { name: "Escudo y Contrahechizo", text: "Reacciones potentes para ti y para tus aliados." }
        ],
        roleplay: [
            "Tu curiosidad es tu motor: ¿qué estudias, qué quieres entender, qué prohibido te tienta?",
            "Los libros, los componentes y las investigaciones dan muchos ganchos de aventura.",
            "Tu personaje suele tener contactos académicos, rivales y mentores."
        ],
        tactics: [
            "Prepara conjuros variados: utilidad, control y daño.",
            "Concéntrate bien: si te golpean, haz la salvación de Constitución para no perder el conjuro.",
            "Eres frágil: usa cobertura, distancia y aliados que te protejan."
        ]
    },
    Artificer: {
        tagline: "Inventor mágico: infunde objetos y apoya con ingenio.",
        hitDie: "d8", key: "Inteligencia", role: "Apoyo, utilidad y combate versátil",
        combat: [
            { name: "Magia con herramientas", text: "Lanzas conjuros usando herramientas de ladrón o de artesano como foco." },
            { name: "Infundir objetos (nv 2)", text: "Imbuyes objetos con efectos permanentes: arma mejorada, armadura mejorada, bolsa sin fondo…" },
            { name: "Conjuros de apoyo", text: "Curación, protección y mejoras para el grupo; una lista corta pero muy práctica." },
            { name: "Especialidad (nv 3)", text: "Alquimista, artillero, herrero de batalla o armero, según lo que quieras construir." },
            { name: "Remendar (truco)", text: "Arregla un objeto roto en un instante." }
        ],
        roleplay: [
            "Tu personaje construye cosas: decide su taller, su inspiración y su gran proyecto.",
            "Cada objeto que lleves puede tener una historia y un nombre. Cuéntala.",
            "La mezcla de magia y tecnología da muchas ocasiones de ser creativo en la mesa."
        ],
        tactics: [
            "Tus infusiones mejoran a todo el grupo: planifícalas antes de la aventura.",
            "Eres un buen apoyo, un lanzador sólido y un buen explorador de trampas y mecanismos.",
            "Consulta con tu DM qué reglas de artífice usáis, porque no forma parte del SRD."
        ]
    }
};
