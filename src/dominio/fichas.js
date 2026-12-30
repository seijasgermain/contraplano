// Fichas de referencias: roles, encuadres y prompts para crear fotos de personajes y lugares.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.
import { nameKey, plain } from "./texto.js";

export const REF_ROLES = {
  face: { label: "Cara de frente", file: "cara", types: ["character"] },
  body: { label: "Cuerpo entero con el vestuario", file: "cuerpo", types: ["character"] },
  view: { label: "Vista general", file: "vista", types: ["location", "object", "style"] },
  detail: { label: "Detalle u otra vista", file: "detalle", types: ["location"] },
  aerial: { label: "Vista aérea", file: "aerea", types: ["location"] },
  reverse: { label: "Otro ángulo", file: "otro-angulo", types: ["location"] },
  // Hoja completa del personaje (opcional): se guarda entera y cada corte usa como máximo una de estas fotos.
  "angle-front": { label: "De frente", file: "frente", types: ["character"], sheet: "angle", short: "de frente" },
  "angle-34": { label: "Tres cuartos", file: "tres-cuartos", types: ["character"], sheet: "angle", short: "tres cuartos" },
  "angle-profile": { label: "Perfil", file: "perfil", types: ["character"], sheet: "angle", short: "de perfil" },
  "angle-back": { label: "Espalda", file: "espalda", types: ["character"], sheet: "angle", short: "de espaldas" },
  "expr-neutral": { label: "Expresión neutral", file: "expresion-neutral", types: ["character"], sheet: "expression", short: "expresión neutral" },
  "expr-happy": { label: "Alegre", file: "expresion-alegre", types: ["character"], sheet: "expression", short: "alegre" },
  "expr-sad": { label: "Triste", file: "expresion-triste", types: ["character"], sheet: "expression", short: "triste" },
  "expr-angry": { label: "Enojo", file: "expresion-enojo", types: ["character"], sheet: "expression", short: "con enojo" },
  "expr-surprise": { label: "Sorpresa", file: "expresion-sorpresa", types: ["character"], sheet: "expression", short: "con sorpresa" },
  "expr-talking": { label: "Hablando o cantando", file: "expresion-hablando", types: ["character"], sheet: "expression", short: "hablando" },
};

export const SHEET_ROLES = Object.keys(REF_ROLES).filter(role => REF_ROLES[role].sheet);

// Reparte varias fotos según su nombre de archivo (retrato, cuerpo-completo, perfil, expresion-Alegre-2…).
export function sheetRoleFor(fileName, type = "character") {
  const name = nameKey(fileName.replace(/\.[a-z0-9]{2,5}$/i, ""));
  if (type === "location") {
    return [["reverse", /otro angulo|contraplano|reverse/], ["aerial", /aere|aerial|drone|cenital|pajaro/], ["detail", /detalle|detail|otra vista/], ["view", /vista general|general|exterior|interior|establishing|vista|principal/]]
      .find(([, pattern]) => pattern.test(name))?.[0] || "";
  }
  const rules = [
    ["expr-neutral", /neutr/], ["expr-happy", /alegr|feliz|happy|sonri|smil|risa/], ["expr-sad", /trist|sad|llor/], ["expr-angry", /enoj|enfad|ira\b|rabia|angry/],
    ["expr-surprise", /sorpr|asombr|surpris/], ["expr-talking", /habl|cant|talk|sing/],
    ["face", /retrato|\bcara\b|rostro|\bface\b|headshot|portrait/], ["body", /cuerpo|full ?body|\bbody\b|vestuario|outfit/],
    ["angle-back", /espalda|\bback\b|detras/], ["angle-profile", /perfil|profile|\bside\b|lateral/], ["angle-34", /tres cuartos|\b3 4\b|three quarter/],
    ["angle-front", /frente|front|frontal/],
  ];
  return rules.find(([, pattern]) => pattern.test(name))?.[0] || "";
}

// ---------- Crear la hoja de un personaje desde una foto ----------
// Gemini escribe la descripción fija mirando la foto, y un modelo de WaveSpeed crea las demás fotos (cara en otro
// estilo, cuerpo por look, ángulos y expresiones) usando la cara de la ficha como referencia. Sin foto, primero crea
// la cara desde la descripción. Cada foto creada se revisa: solo entra a la ficha la que se aprueba con «Usar».
// Sirve en la biblioteca y en las fichas del proyecto.
export const SHEET_STYLES = {
  photo: { label: "Ultra realista", prompt: "Photorealistic photograph, natural skin texture, true-to-life detail." },
  cinema: { label: "Cinematográfico", prompt: "Cinematic film still look, photorealistic, shallow depth of field, filmic color grading." },
  "3d": { label: "3D animación (tipo Pixar)", prompt: "Stylized 3D animated feature film character render: appealing proportions, large expressive eyes, soft subsurface skin, polished CG materials, soft global illumination." },
  cartoon: { label: "Cartoon", prompt: "2D cartoon illustration: clean bold outlines, flat vibrant colors, simplified shapes." },
  anime: { label: "Anime", prompt: "Anime illustration: clean line art, cel shading, expressive eyes." },
  clay: { label: "Plastilina", prompt: "Claymation stop-motion character: handmade plasticine look, visible fingerprints and soft clay texture." },
  comic: { label: "Cómic", prompt: "Comic book illustration: inked line art, halftone shading, bold colors." },
  custom: { label: "Otro", prompt: "" },
};

export const SHEET_PROMPTS = {
  face: "Head-and-shoulders portrait, looking straight at the camera, neutral relaxed expression, mouth closed.",
  body: "Full-body shot, standing naturally, the whole figure visible from head to feet, facing the camera.",
  "angle-front": "Head-and-shoulders portrait, looking straight at the camera, neutral relaxed expression.",
  "angle-34": "Head-and-shoulders portrait in three-quarter view: head turned about 45 degrees to one side, eyes following the head, neutral expression.",
  "angle-profile": "Head-and-shoulders portrait in strict side profile (90 degrees), neutral expression.",
  "angle-back": "Head-and-shoulders view from directly behind: back of the head, hair and shoulders visible, face not visible.",
  "expr-neutral": "Close-up portrait facing the camera with a calm neutral expression, mouth closed.",
  "expr-happy": "Close-up portrait facing the camera, genuinely happy, wide natural smile.",
  "expr-sad": "Close-up portrait facing the camera, sad expression, downturned mouth, glassy eyes.",
  "expr-angry": "Close-up portrait facing the camera, angry expression, furrowed brows, tense jaw.",
  "expr-surprise": "Close-up portrait facing the camera, surprised expression, raised eyebrows, mouth slightly open.",
  "expr-talking": "Close-up portrait facing the camera, captured mid-sentence while talking or singing, mouth naturally open.",
};

export const LOCATION_PROMPTS = {
  view: "Wide establishing shot that shows the whole place.",
  detail: "Closer view of a characteristic corner or detail of the same place, from a different angle.",
  aerial: "Aerial drone view from above of the same place, showing its layout and surroundings.",
  reverse: "Wide view of the same place seen from a different camera position.",
};

/** Vistas de un escenario, en el orden en que se crean y se mandan. */
export const LOCATION_ROLES = ["view", "detail", "aerial", "reverse"];

export function sheetTargets(adapter) {
  if (adapter.type === "location") return LOCATION_ROLES.map((role, index) => ({ key: role, role, look: "", label: REF_ROLES[role].label, order: index + 1, group: "Vistas del lugar (en este orden)" }));
  if (adapter.type === "object") return [{ key: "view", role: "view", look: "", label: "Foto del objeto", group: "Foto" }];
  const targets = [{ key: "face", role: "face", look: "", label: "Cara de frente", group: "Cara" }];
  for (const look of adapter.looks()) targets.push({ key: "body-" + look.id, role: "body", look: look.id, label: "Cuerpo entero · " + look.name, group: "Cuerpo y vestuario" });
  for (const role of SHEET_ROLES) targets.push({ key: role, role, look: "", label: REF_ROLES[role].label, group: REF_ROLES[role].sheet === "angle" ? "Ángulos" : "Expresiones" });
  return targets;
}

export const sheetRealistic = (gen) => gen.style === "photo" || gen.style === "cinema";

// Medidas reales en el prompt: sin ellas los modelos cambian las proporciones del lugar, la persona o el objeto.
export function sheetScale(adapter, target = null) {
  const measures = plain(adapter.measures?.() || "");
  if (!measures) return "";
  // Sin puertas ni muebles de ejemplo: el modelo los agregaba a lugares sin construcciones (20-dic, «El Cosmos Radiante»).
  if (adapter.type === "location") return "Real-world size: " + measures + ". Keep these real proportions for everything described.";
  if (adapter.type === "object") return "Real size: " + measures + ". Keep its true proportions.";
  return target && ["face", "expr-neutral", "expr-happy", "expr-sad", "expr-angry", "expr-surprise", "expr-talking"].includes(target.role) ? "" :
    "Height: " + measures + ". Realistic body proportions for this height.";
}

// Lugares: solo lo que dice la descripción, sin construcciones, objetos, personas ni animales agregados.
export const LOCATION_ONLY_DESCRIBED = "Show only what the location description names. Do not add buildings, huts, structures, fences, roads, vehicles, instruments, equipment, signs, furniture or animals that are not in the description.";

// Época y lugar del estilo del video (si está puesta), para que el lugar no salga de otro tiempo o mundo.
export const locationEra = (era) => plain(era || "") ? "Period and world: " + plain(era).replace(/[.\s]+$/, "") + ". Nothing from another period or world." : "";

export function sheetTextPrompt(adapter, gen, era = "") {
  const style = "Style: " + (sheetStyleText(gen) || SHEET_STYLES.photo.prompt);
  if (adapter.type === "location") {
    return ["Establishing shot of one original location, to be reused as the reference for every shot set there.", "Location: " + plain(adapter.description()) + ".", sheetScale(adapter),
      locationEra(era), style, LOCATION_PROMPTS.view, "Clear, well-lit view with readable details of what is described.", LOCATION_ONLY_DESCRIBED, "No people, no text, no watermark."].filter(Boolean).join("\n");
  }
  if (adapter.type === "object") {
    return ["Reference photo of one original object, to be reused in every shot where it appears.", "Object: " + plain(adapter.description()) + ".", sheetScale(adapter), style,
      "The whole object centered and in focus, plain light-gray seamless background, soft even light. No people, no text, no watermark."].filter(Boolean).join("\n");
  }
  const look = adapter.looks()[0];
  return [
    "Character reference portrait of one original character, to be reused as the identity reference for a whole character sheet.",
    "Character: " + plain(adapter.description()) + ".",
    plain(look?.wardrobe) ? "Outfit: " + plain(look.wardrobe) + "." : "",
    "Style: " + (sheetStyleText(gen) || SHEET_STYLES.photo.prompt),
    SHEET_PROMPTS.face,
    "Clear, well-defined facial features, the whole head and hair visible. Plain light-gray seamless background, soft even light, sharp focus. Only this one character, no text, no watermark.",
  ].filter(Boolean).join("\n");
}

export const sheetStyleText = (gen) => gen.style === "custom" ? plain(gen.custom) : SHEET_STYLES[gen.style].prompt;

export function sheetPrompt(adapter, gen, target, era = "") {
  const realistic = sheetRealistic(gen);
  const style = "Style: " + (sheetStyleText(gen) || SHEET_STYLES.photo.prompt);
  if (adapter.type === "location") {
    return ["The reference image shows a location. Create a new image of exactly the same place.",
      "Keep the same architecture, layout, materials, colors, furniture, landmarks, vegetation and time of day.",
      plain(adapter.description()) ? "Location: " + plain(adapter.description()) + "." : "", sheetScale(adapter), locationEra(era), style, LOCATION_PROMPTS[target.role],
      "Do not add buildings, structures, fences, vehicles, instruments, signs or animals that are neither in the reference image nor in the description. No people, no text, no watermark."].filter(Boolean).join("\n");
  }
  if (adapter.type === "object") {
    return ["The reference image shows an object. Create a new image of exactly the same object.",
      "Keep the same shape, proportions, materials, colors, markings and wear.",
      plain(adapter.description()) ? "Object: " + plain(adapter.description()) + "." : "", sheetScale(adapter), style,
      "The whole object centered and in focus, plain light-gray seamless background, soft even light. No people, no text, no watermark."].filter(Boolean).join("\n");
  }
  const look = adapter.looks().find(item => item.id === target.look);
  const description = plain(adapter.description());
  // Cuerpo entero con la ropa de otra imagen (la del corte de donde salió el look, o su foto anterior): solo la ropa.
  const outfit = target.role === "body" && target.outfit;
  return [
    outfit ? "The first reference image shows the character. The second reference image shows the outfit. Create a new image of exactly the same character wearing exactly that outfit." :
      "The reference image shows the character. Create a new image of exactly the same character.",
    realistic ? "Keep the identical face, facial structure, eyes, nose, mouth, skin tone, age, hair color, hairstyle and any distinctive marks. Do not beautify, de-age or change ethnicity." :
      "Keep the same recognizable identity in this style: face shape, eye color, skin tone, hair color and hairstyle, age and distinctive marks.",
    description ? "Character: " + description + "." : "",
    sheetScale(adapter, target),
    "Style: " + (sheetStyleText(gen) || SHEET_STYLES.photo.prompt),
    SHEET_PROMPTS[target.role],
    outfit ? "Outfit: exactly the clothes, shoes and accessories worn in the second reference image" + (plain(look?.wardrobe) ? " (" + plain(look.wardrobe).replace(/[.\s]+$/, "") + ")" : "") +
      ", with the same garment type, cut, length, color and fabric, the whole outfit visible. Take only the clothes from that image: ignore its background, furniture, pose, framing and lighting." :
    target.role === "body" ? (plain(look?.wardrobe) ? "Outfit: " + plain(look.wardrobe) + "." : "Same outfit as in the reference image.") : "Same clothing as in the reference image.",
    "Plain light-gray seamless background, soft even light, sharp focus. Only this one character, no text, no watermark.",
  ].filter(Boolean).join("\n");
}

// ---------- Qué fotos de la ficha usa el guion ----------
// Foto extra de la hoja completa para un personaje en un corte: el ángulo o la expresión que pide el corte.
// En primeros planos manda la expresión; en planos abiertos, el ángulo. Si el corte no pide nada, no se agrega.
export const SHEET_WORDS = [
  ["angle-back", /\b(espalda|espaldas|de atras|desde atras|back view|from behind)\b/],
  ["angle-profile", /\b(perfil|de lado|lateral|profile|side view)\b/],
  ["angle-34", /\b(tres cuartos|3 4|three quarter|tres cuartas)\b/],
  ["angle-front", /\b(de frente|frontal|mira a camara|mirando a camara|a camara|facing camera)\b/],
  ["expr-sad", /\b(triste|llora|llorando|lagrimas|melancolic\w*|nostalgic\w*|dolor|sad|crying)\b/],
  ["expr-happy", /\b(alegre|feliz|sonrie\w*|sonrisa|rie|riendo|carcajada|happy|smil\w*|laugh\w*)\b/],
  ["expr-angry", /\b(enojad\w*|enfadad\w*|furios\w*|rabia|ira|grita\w*|angry|furious)\b/],
  ["expr-surprise", /\b(sorprendid\w*|sorpresa|asombr\w*|impactad\w*|surpris\w*|shock\w*)\b/],
  ["expr-talking", /\b(canta|cantando|habla|hablando|dice|interpreta|sings?|singing|talk\w*)\b/],
];
export const CLOSE_SHOT = /\b(primer\w* plano|primerisimo|close|closeup|detalle|plano medio corto|retrato)\b/;
// Planos donde la segunda foto del escenario es la aérea (en los demás, el detalle).
export const AERIAL_SHOT = /\b(aere\w*|drone|dron|cenital|vista de pajaro|aerial|bird s eye|plano general extremo|gran plano general)\b/;

const shotText = (cut) => nameKey([cut.shot, cut.camera, cut.action].join(" "));

/** Fotos de la hoja que pide un corte, de la que más sirve a la que menos (el corte usa la primera que exista). */
export function sheetWanted(cut) {
  const text = shotText(cut);
  const wanted = SHEET_WORDS.filter(([, pattern]) => pattern.test(text)).map(([role]) => role);
  if (cut.lipsync && !wanted.includes("expr-talking")) wanted.push("expr-talking");
  const close = CLOSE_SHOT.test(text);
  const kind = (role) => REF_ROLES[role].sheet;
  return wanted.sort((a, b) => (kind(a) === kind(b) ? 0 : (kind(a) === "expression") === close ? -1 : 1));
}

// Planos que miran el lugar desde el otro lado.
export const REVERSE_SHOT = /\b(contraplano|contracampo|angulo opuesto|reverse shot|reverse angle)\b/;
export const reverseShot = (cut) => REVERSE_SHOT.test(shotText(cut));

export const aerialShot = (cut) => AERIAL_SHOT.test(shotText(cut));

/** «Corte 4», «Cortes 4 y 11», «Cortes 4, 7 y 11» o «Cortes 4, 7, 11 y 3 más». */
export function cutsLabel(indexes) {
  const list = [...new Set(indexes)].sort((a, b) => a - b);
  if (list.length === 1) return "Corte " + list[0];
  if (list.length <= 4) return "Cortes " + list.slice(0, -1).join(", ") + " y " + list[list.length - 1];
  return "Cortes " + list.slice(0, 3).join(", ") + " y " + (list.length - 3) + " más";
}

/**
 * En qué grupo va cada foto de la ficha y por qué:
 * - need: sin ella el corte no sale fiel (cara o vista general, y el cuerpo de cada look que se usa).
 * - script: opcional, pero algún corte la usaría (ángulo o expresión que pide su texto, detalle o vista aérea).
 * - more: a pedido; ningún corte la usa hoy.
 * uses: los cortes donde sale la ficha, [{ index, look ("" si falta elegirlo), wanted: sheetWanted(cut), aerial }],
 * o null sin guion (biblioteca o proyecto sin cortes con ella): entonces solo la base y los looks son necesarios.
 */
export function sheetTiers(type, targets, uses) {
  const out = new Map();
  const has = Array.isArray(uses) && uses.length > 0;
  for (const target of targets) {
    let tier = "more";
    let reason = has ? "Ningún corte la pide" : "";
    const pick = (cuts) => cuts.map(use => use.index);
    if (target.role === "face" || target.role === "view") {
      tier = "need";
      reason = has ? "Va en " + uses.length + (uses.length === 1 ? " corte" : " cortes") : "Base de la ficha";
    } else if (target.role === "body") {
      const cuts = has ? uses.filter(use => !use.look || use.look === target.look) : [];
      if (!has || cuts.length) {
        tier = "need";
        reason = !has ? "Cuerpo y ropa del look" : cutsLabel(pick(cuts)) + (cuts.some(use => !use.look) ? " (falta elegir el look en algún corte)" : "");
      } else {
        reason = "Ningún corte usa este look";
      }
    } else if (has && ["detail", "aerial", "reverse"].includes(target.role)) {
      // La segunda foto del corte: la aérea, el otro ángulo o, si no pide ninguno, el detalle.
      const cuts = uses.filter(use => target.role === (use.aerial ? "aerial" : use.reverse ? "reverse" : "detail"));
      if (cuts.length) {
        tier = "script";
        reason = target.role === "aerial" ? cutsLabel(pick(cuts)) + (cuts.length === 1 ? " es plano aéreo" : " son planos aéreos") : target.role === "reverse" ? cutsLabel(pick(cuts)) + " · contraplano" : "Segunda foto en " + cutsLabel(pick(cuts)).toLowerCase();
      }
    } else if (has && REF_ROLES[target.role]?.sheet) {
      const cuts = uses.filter(use => use.wanted[0] === target.role);
      if (cuts.length) {
        tier = "script";
        reason = cutsLabel(pick(cuts)) + " · " + REF_ROLES[target.role].short;
      }
    }
    out.set(target.key, { tier, reason });
  }
  return out;
}

/** Prompt para hacer la foto por fuera: primero en qué orden adjuntar las referencias, después el prompt de la app. */
export function sheetOwnText(prompt, refs = []) {
  if (!refs.length) return prompt;
  return ["Attach the reference images in this order:", ...refs.map((label, index) => "Image " + (index + 1) + ": " + label + "."), "", prompt].join("\n");
}

export const facePhoto = (item) => item.photos.find(photo => photo.role === "face") || null;

export const bodyPhoto = (item, look) => item.photos.find(photo => photo.role === "body" && (photo.look || "a") === (look?.id || "a")) || null;

export const viewPhoto = (item) => item.photos.find(photo => photo.role === "view") || null;

// Clave de color de una foto del armado (cara y fotos extra de un personaje → la persona; cuerpo entero → su vestuario).
export function refPhotoKey(entry) {
  if (!entry.item) return "";
  if (entry.kind === "body") return entry.item.id + ":look";
  return ["face", "sheet", "location", "location-extra", "object"].includes(entry.kind) ? entry.item.id : "";
}

// Sin el armado de la ventana (lista de prompts): ¿esa cosa tiene foto en su ficha?
export function refHasPhoto(key, info) {
  if (key.endsWith(":look")) return Boolean(info.look && bodyPhoto(info.item, info.look));
  if (info.what === "persona") return Boolean(facePhoto(info.item));
  if (info.what === "escenario") return info.item.photos.some(photo => LOCATION_ROLES.includes(photo.role));
  return Boolean(viewPhoto(info.item));
}
