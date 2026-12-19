/* Textos de «Comprobar» en castellano, euskera (borrador, sin revisar) e inglés.
 * Cada aviso: [qué pasa, por qué, cómo se arregla]. {x} = dato del aviso. */
import type { ConverterKind, IssueCode } from "./rules";

export type Lang = "es" | "eu" | "en";
export const LANGS: Lang[] = ["es", "eu", "en"];
type Entry = [what: string, why: string, how: string];
interface Pack {
  ui: Record<"tartanga" | "spot" | "faults" | "replace" | "check" | "flow" | "flowHint" | "title" | "ok" | "okNote" | "errors" | "warnings" | "notes" | "format" | "hd" | "uhd" | "why" | "how" | "show" | "close" | "fixFailed" | "empty" | "limits", string>;
  fix: Record<ConverterKind, string>;
  signals: Record<string, string>;
  issues: Record<IssueCode, Entry>;
}

export const TEXTS: Record<Lang, Pack> = {
  es: {
    ui: { tartanga: "Plató de Tartanga", spot: "Spot Astea 2026", faults: "Ejemplo con fallos", replace: "Se va a sustituir el esquema que tienes abierto. Lo que no hayas guardado se pierde. ¿Seguir?", check: "Comprobar", flow: "Ver señal", flowHint: "Anima los cables en el sentido de la señal. Los que tienen un fallo salen cortados y con un aspa.", title: "Comprobar el esquema", ok: "No he encontrado fallos", okNote: "Solo reviso señales, conectores, distancias y HD/4K. No sustituye a probarlo con los equipos.",
      errors: "Fallos", warnings: "Para revisar", notes: "Notas", format: "Trabajo en", hd: "HD", uhd: "4K", why: "Por qué", how: "Cómo se arregla", show: "Ver en el esquema", close: "Cerrar",
      fixFailed: "No he podido colocar el conversor. Búscalo en la biblioteca y ponlo a mano.", empty: "Coloca equipos y únelos con cables para poder comprobarlos.",
      limits: "Las distancias son orientativas: dependen de la calidad del cable." },
    fix: { "sdi>hdmi": "Poner conversor SDI → HDMI", "hdmi>sdi": "Poner conversor HDMI → SDI", "sdi>audio": "Poner desembebedor SDI → audio", "audio>sdi": "Poner embebedor audio → SDI", down: "Poner conversor de 4K a HD" },
    signals: { "analog-audio": "audio analógico", "speaker-level": "señal de altavoz", genlock: "referencia", ethernet: "red", fiber: "fibra", power: "corriente", timecode: "código de tiempo" },
    issues: {
      convert: ["{a} saca {sa} y {b} espera {sb}", "Son señales distintas: aunque encuentres un cable que encaje, el equipo no entiende lo que le llega.", "Pon entre los dos un conversor de {sa} a {sb}."],
      amp: ["{a} no puede mover {b}", "Una salida de línea tiene muy poca potencia. Un altavoz pasivo necesita un amplificador delante.", "Pon un amplificador entre los dos, o usa un altavoz autoamplificado."],
      spkline: ["{a} puede quemar {b}", "La salida de altavoz de un amplificador lleva mucha más tensión que una señal de línea.", "Saca la señal de una salida de línea, antes del amplificador."],
      sameplug: ["{a} y {b} tienen el mismo conector, pero señales distintas", "Que el conector entre no basta: uno lleva {sa} y el otro {sb}.", "Busca en los equipos una toma que lleve la misma señal, o usa un conversor."],
      nofit: ["El cable no encaja entre {a} y {b}", "Una toma es {ca} y la otra {cb}.", "Usa un cable con un conector en cada punta o un adaptador."],
      signal: ["{a} saca {sa} y {b} espera {sb}", "Son señales distintas y no se entienden entre sí.", "Busca una toma que lleve la misma señal, o un equipo que convierta de una a otra."],
      long: ["{m} m es demasiado para {c}", "De {a} a {b}. Como norma, {c} aguanta hasta {l} m: más lejos la señal se debilita y puede fallar.", "{longfix}"],
      longpatch: ["{m} m en total es demasiado para {c}", "De {a} a {b}. El panel no refuerza la señal, así que los tramos se suman. Como norma, {c} aguanta hasta {l} m.", "{longfix}"],
      longfiber: ["{m} m de fibra: compruébalo", "De {a} a {b}. El alcance depende del tipo de fibra y de los conversores. Aquí avisamos a partir de {l} m.", "Mira en el manual de los conversores qué distancia y qué fibra admiten."],
      long4k: ["{n} cables SDI no valdrían para 4K", "Pasan de {l} m. En HD van bien, pero el 4K (12G-SDI) llega a menos distancia.", "Si algún día trabajas en 4K, acórtalos o pásalos a fibra."],
      res4k: ["{b} no admite 4K", "Le llega 4K desde {a}, y ese equipo solo trabaja en HD: no se verá nada.", "Pon la cámara o la fuente en HD, o un conversor de 4K a HD en medio."],
      "res4kmaybe": ["A {b} le puede llegar 4K", "Viene de {a}, que recibe fuentes en HD y en 4K. Si eliges una en 4K, {b} no la verá.", "Pon todas las fuentes en HD, o un conversor de 4K a HD antes de ese equipo."],
      "set-hd": ["Pon en HD: {l}", "Pueden sacar 4K, pero están conectados a equipos que solo admiten HD.", "Ponlos a trabajar en 1080 desde su menú."],
      hdonly: ["Solo trabajan en HD: {l}", "Has elegido 4K, pero estos equipos no lo admiten.", "Trabaja en HD, o usa equipos que admitan 4K."],
      unknown4k: ["No sé si admiten 4K: {l}", "La ficha de la biblioteca no lo dice.", "Míralo en el manual antes de darlo por bueno."],
      outout: ["Has unido dos salidas", "{a} y {b} envían señal las dos, y ninguna la recibe.", "Lleva una de ellas a una entrada."],
      inin: ["Has unido dos entradas", "{a} y {b} esperan señal las dos, y ninguna la envía.", "Una de las puntas tiene que ser una salida."],
      busy: ["Hay {n} cables en {p}", "En una toma entra un solo cable.", "Para repartir una señal usa un distribuidor; para juntar varias, un mezclador o una matriz."],
      patchend: ["El recorrido termina en un panel", "El cable llega a {a}, pero no sigue hasta ningún equipo.", "Conecta el otro lado del panel."],
      halfconv: ["{a} está a medio conectar", "Un conversor necesita una señal que entre y otra que salga.", "Conecta el lado que falta."],
      dupip: ["Dirección IP repetida: {ip}", "La tienen {l}. Dos equipos con la misma dirección se estorban y fallan los dos.", "Pon una dirección distinta a cada uno."],
      alone: ["Sin conectar: {l}", "No tienen ningún cable.", "Conéctalos o quítalos del esquema."],
      nolength: ["Faltan los metros en {n} de {t} cables", "Sin la longitud no puedo comprobar las distancias.", "Clic derecho en el cable y escribe la longitud (por ejemplo, 25 m)."],
    },
  },
  eu: {
    ui: { tartanga: "Tartangako platoa", spot: "Spot Astea 2026", faults: "Akatsak dituen adibidea", replace: "Irekita duzun eskema ordeztuko da. Gorde ez duzuna galdu egingo da. Jarraitu?", check: "Egiaztatu", flow: "Ikusi seinalea", flowHint: "Kableak seinalearen noranzkoan animatzen ditu. Akatsa dutenak etenda eta gurutze batekin agertzen dira.", title: "Egiaztatu eskema", ok: "Ez dut akatsik aurkitu", okNote: "Seinaleak, konektoreak, distantziak eta HD/4K baino ez ditut begiratzen. Ekipoekin probatzea beharrezkoa da.",
      errors: "Akatsak", warnings: "Berrikusteko", notes: "Oharrak", format: "Lan-formatua", hd: "HD", uhd: "4K", why: "Zergatik", how: "Nola konpondu", show: "Ikusi eskeman", close: "Itxi",
      fixFailed: "Ezin izan dut bihurgailua jarri. Bilatu liburutegian eta jarri eskuz.", empty: "Jarri ekipoak eta lotu kableekin, egiaztatu ahal izateko.",
      limits: "Distantziak gutxi gorabeherakoak dira: kablearen kalitatearen araberakoak." },
    fix: { "sdi>hdmi": "Jarri SDI → HDMI bihurgailua", "hdmi>sdi": "Jarri HDMI → SDI bihurgailua", "sdi>audio": "Jarri SDI → audio bereizgailua", "audio>sdi": "Jarri audio → SDI txertagailua", down: "Jarri 4K-tik HD-rako bihurgailua" },
    signals: { "analog-audio": "audio analogikoa", "speaker-level": "bozgorailu-seinalea", genlock: "erreferentzia", ethernet: "sarea", fiber: "zuntza", power: "korrontea", timecode: "denbora-kodea" },
    issues: {
      convert: ["Seinale desberdinak: {a} ({sa}) eta {b} ({sb})", "Kablea sartu arren, ekipoak ez du ulertzen iristen zaiona.", "Jarri bihurgailu bat bien artean: {sa} → {sb}."],
      amp: ["{a} irteerak ezin du {b} mugitu", "Linea-irteera batek oso potentzia txikia du. Bozgorailu pasibo batek anplifikadorea behar du aurretik.", "Jarri anplifikadore bat bien artean, edo erabili bozgorailu autoanplifikatua."],
      spkline: ["{a} irteerak {b} erre dezake", "Anplifikadore baten bozgorailu-irteerak linea-seinaleak baino askoz tentsio handiagoa du.", "Hartu seinalea linea-irteera batetik, anplifikadorearen aurretik."],
      sameplug: ["Konektore bera, seinale desberdinak: {a} eta {b}", "Konektorea sartzea ez da nahikoa: batak {sa} darama eta besteak {sb}.", "Bilatu seinale bera daraman hartunea, edo erabili bihurgailu bat."],
      nofit: ["Kablea ez da sartzen: {a} eta {b}", "Hartune bat {ca} da eta bestea {cb}.", "Erabili mutur bakoitzean konektore egokia duen kablea, edo egokitzaile bat."],
      signal: ["Seinale desberdinak: {a} ({sa}) eta {b} ({sb})", "Ez dute elkar ulertzen.", "Bilatu seinale bera daraman hartunea, edo bihurgailu bat."],
      long: ["{m} m gehiegi da: {c}", "{a} → {b}. Arau orokor gisa, {c} kablearen muga {l} m da: urrunago seinalea ahuldu egiten da eta huts egin dezake.", "{longfix}"],
      longpatch: ["Guztira {m} m gehiegi da: {c}", "{a} → {b}. Panelak ez du seinalea indartzen, beraz tarteak batu egiten dira. Muga {l} m da.", "{longfix}"],
      longfiber: ["{m} m zuntz: egiaztatu", "{a} → {b}. Irismena zuntz motaren eta bihurgailuen araberakoa da. Hemen {l} m-tik aurrera abisatzen dugu.", "Begiratu bihurgailuen eskuliburuan zer distantzia eta zuntz onartzen dituzten."],
      long4k: ["SDI {n} kablek ez lukete 4K-rako balio", "{l} m baino gehiago dituzte. HD-n ondo doaz, baina 4K (12G-SDI) distantzia laburragora iristen da.", "4K-n lan egin behar baduzu, laburtu edo pasatu zuntzera."],
      res4k: ["{b}: ez du 4K onartzen", "{a} irteeratik 4K iristen zaio, eta ekipo horrek HD-n bakarrik lan egiten du: ez da ezer ikusiko.", "Jarri kamera edo iturria HD-n, edo 4K-tik HD-rako bihurgailu bat tartean."],
      "res4kmaybe": ["{b}: 4K irits dakioke", "{a} irteeratik dator, eta horrek HD eta 4K iturriak jasotzen ditu.", "Jarri iturri guztiak HD-n, edo 4K-tik HD-rako bihurgailu bat ekipo horren aurretik."],
      "set-hd": ["Jarri HD-n: {l}", "4K atera dezakete, baina HD bakarrik onartzen duten ekipoetara konektatuta daude.", "Aukeratu 1080 haien menuan."],
      hdonly: ["HD-n bakarrik lan egiten dute: {l}", "4K aukeratu duzu, baina ekipo hauek ez dute onartzen.", "Lan egin HD-n, edo erabili 4K onartzen duten ekipoak."],
      unknown4k: ["Ez dakit 4K onartzen duten: {l}", "Liburutegiko fitxak ez du esaten.", "Begiratu eskuliburuan ontzat eman aurretik."],
      outout: ["Bi irteera lotu dituzu", "{a} eta {b}: biek bidaltzen dute seinalea, eta inork ez du jasotzen.", "Eraman bat sarrera batera."],
      inin: ["Bi sarrera lotu dituzu", "{a} eta {b}: biek seinalea espero dute, eta inork ez du bidaltzen.", "Mutur batek irteera izan behar du."],
      busy: ["{n} kable daude hemen: {p}", "Hartune batean kable bakarra sartzen da.", "Seinalea banatzeko erabili banatzaile bat; hainbat batzeko, nahasgailua edo matrizea."],
      patchend: ["Ibilbidea panel batean amaitzen da", "Kablea hona iristen da: {a}, baina ez du ekiporaino jarraitzen.", "Konektatu panelaren beste aldea."],
      halfconv: ["{a}: erdizka konektatuta", "Bihurgailu batek sarrerako eta irteerako seinalea behar ditu.", "Konektatu falta den aldea."],
      dupip: ["IP helbide errepikatua: {ip}", "Hauek dute: {l}. Helbide bera duten bi ekipok elkar oztopatzen dute.", "Jarri helbide desberdina bakoitzari."],
      alone: ["Konektatu gabe: {l}", "Ez dute kablerik.", "Konektatu edo kendu eskematik."],
      nolength: ["Metroak falta dira: {t} kabletik {n}", "Luzerarik gabe ezin ditut distantziak egiaztatu.", "Egin klik eskuineko botoiarekin kablean eta idatzi luzera (adibidez, 25 m)."],
    },
  },
  en: {
    ui: { tartanga: "Tartanga studio", spot: "Spot Astea 2026", faults: "Example with faults", replace: "This replaces the schematic you have open. Anything unsaved is lost. Continue?", check: "Check", flow: "Show signal", flowHint: "Animates cables in the direction of the signal. Faulty ones are shown broken, with a cross.", title: "Check the diagram", ok: "No faults found", okNote: "This only checks signals, connectors, distances and HD/4K. It doesn't replace testing the real gear.",
      errors: "Faults", warnings: "To review", notes: "Notes", format: "Working in", hd: "HD", uhd: "4K", why: "Why", how: "How to fix it", show: "Show on diagram", close: "Close",
      fixFailed: "I couldn't place the converter. Find it in the library and add it by hand.", empty: "Place some devices and connect them so they can be checked.",
      limits: "Distances are guidelines: they depend on cable quality." },
    fix: { "sdi>hdmi": "Add SDI → HDMI converter", "hdmi>sdi": "Add HDMI → SDI converter", "sdi>audio": "Add SDI → audio de-embedder", "audio>sdi": "Add audio → SDI embedder", down: "Add 4K to HD converter" },
    signals: { "analog-audio": "analog audio", "speaker-level": "speaker level", genlock: "reference", ethernet: "network", fiber: "fiber", power: "power", timecode: "timecode" },
    issues: {
      convert: ["{a} sends {sa} but {b} expects {sb}", "They are different signals: even if a cable fits, the device can't understand what it receives.", "Put a {sa} to {sb} converter between them."],
      amp: ["{a} can't drive {b}", "A line output has very little power. A passive speaker needs an amplifier in front of it.", "Put an amplifier between them, or use a powered speaker."],
      spkline: ["{a} could damage {b}", "An amplifier's speaker output carries far more voltage than a line signal.", "Take the signal from a line output, before the amplifier."],
      sameplug: ["{a} and {b} share a connector but carry different signals", "A plug that fits isn't enough: one carries {sa} and the other {sb}.", "Find a port that carries the same signal, or use a converter."],
      nofit: ["The cable doesn't fit between {a} and {b}", "One port is {ca} and the other is {cb}.", "Use a cable with the right connector at each end, or an adapter."],
      signal: ["{a} sends {sa} but {b} expects {sb}", "They are different signals and don't understand each other.", "Find a port that carries the same signal, or a device that converts between them."],
      long: ["{m} m is too long for {c}", "From {a} to {b}. As a rule, {c} reaches {l} m: beyond that the signal weakens and may fail.", "{longfix}"],
      longpatch: ["{m} m in total is too long for {c}", "From {a} to {b}. A patch panel doesn't boost the signal, so the lengths add up. As a rule, {c} reaches {l} m.", "{longfix}"],
      longfiber: ["{m} m of fiber: check it", "From {a} to {b}. The reach depends on the fiber type and the converters. We flag anything over {l} m.", "Check the converters' manual for the distance and fiber they support."],
      long4k: ["{n} SDI cables wouldn't work for 4K", "They are longer than {l} m. Fine for HD, but 4K (12G-SDI) doesn't reach as far.", "If you ever work in 4K, shorten them or move them to fiber."],
      res4k: ["{b} doesn't accept 4K", "It receives 4K from {a} and only works in HD: you won't see a picture.", "Set the camera or source to HD, or put a 4K to HD converter in between."],
      "res4kmaybe": ["{b} might receive 4K", "It is fed by {a}, which has both HD and 4K sources. Pick a 4K one and {b} won't show it.", "Set every source to HD, or put a 4K to HD converter before that device."],
      "set-hd": ["Set to HD: {l}", "They can output 4K but are connected to HD-only devices.", "Set them to 1080 in their menu."],
      hdonly: ["HD only: {l}", "You chose 4K, but these devices don't support it.", "Work in HD, or use devices that support 4K."],
      unknown4k: ["I don't know if these accept 4K: {l}", "The library entry doesn't say.", "Check the manual before relying on it."],
      outout: ["Two outputs are connected together", "{a} and {b} both send a signal and neither receives it.", "Take one of them to an input."],
      inin: ["Two inputs are connected together", "{a} and {b} both wait for a signal and neither sends it.", "One end has to be an output."],
      busy: ["There are {n} cables in {p}", "Only one cable fits in a port.", "Use a distribution amplifier to split a signal; a switcher or router to combine several."],
      patchend: ["The run ends at a patch panel", "The cable reaches {a} but doesn't go on to any device.", "Connect the other side of the panel."],
      halfconv: ["{a} is only half connected", "A converter needs a signal going in and one coming out.", "Connect the missing side."],
      dupip: ["Duplicate IP address: {ip}", "Used by {l}. Two devices with the same address clash and both fail.", "Give each one a different address."],
      alone: ["Not connected: {l}", "They have no cables.", "Connect them or remove them from the diagram."],
      nolength: ["{n} of {t} cables have no length", "Without it I can't check the distances.", "Right-click the cable and type its length (for example, 25 m)."],
    },
  },
};

/** Qué hacer cuando un cable es demasiado largo, según la señal. */
export const LONG_FIX: Record<Lang, Record<"sdi" | "hdmi" | "network" | "usb" | "other", string>> = {
  es: { sdi: "Pásalo a fibra, con un conversor en cada punta, o pon un equipo que regenere la señal a mitad de camino.", hdmi: "Convierte a SDI para la parte larga, o usa un extensor HDMI o un cable HDMI de fibra.", network: "Pon un switch de red a mitad de camino, o pásalo a fibra.", usb: "Acerca los equipos o usa un extensor USB.", other: "Acorta el recorrido o usa una caja de escenario digital más cerca." },
  eu: { sdi: "Pasatu zuntzera, mutur bakoitzean bihurgailu batekin, edo jarri erdibidean seinalea birsortzen duen ekipo bat.", hdmi: "Bihurtu SDI-ra tarte luzerako, edo erabili HDMI luzagailua edo zuntzezko HDMI kablea.", network: "Jarri sareko switch bat erdibidean, edo pasatu zuntzera.", usb: "Hurbildu ekipoak edo erabili USB luzagailua.", other: "Laburtu ibilbidea edo erabili eszenatoki-kutxa digital bat hurbilago." },
  en: { sdi: "Move it to fiber, with a converter at each end, or add a device that regenerates the signal halfway.", hdmi: "Convert to SDI for the long stretch, or use an HDMI extender or a fiber HDMI cable.", network: "Put a network switch halfway, or move it to fiber.", usb: "Move the devices closer or use a USB extender.", other: "Shorten the run or use a digital stage box closer to the source." },
};

export const fill = (text: string, args: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k) => (k in args ? String(args[k]) : m));
