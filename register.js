const MODULE_ID = 'traduccion-coc-core-es';
const PREMIUM = 'cha-coc-fvtt-en-keeperitems';
const SPELLS_PACK = `${PREMIUM}.spells`;

/**
 * Protección del premium: Babele traduce todo lo que se lee de sus compendios. Si alguien guarda esos
 * documentos (por ejemplo, la migración de CoC7 al instalar o actualizar módulos), el texto traducido se
 * escribiría en el premium. Mientras Babele lo esté traduciendo, se cancela cualquier escritura en él.
 * En inglés no se bloquea nada.
 */
let avisado = false;
function protegerPremium(doc) {
    const pack = doc?.pack;
    if (!pack?.startsWith(`${PREMIUM}.`) || !game.babele?.translatedCompendiumFor?.(pack)) return true;
    console.warn(`${MODULE_ID} | escritura bloqueada en ${pack} (${doc.documentName} ${doc.id}): el compendio se está mostrando traducido`);
    if (!avisado) {
        avisado = true;
        ui.notifications?.warn(`Traducción CoC: se ha bloqueado una escritura en el compendio premium «${game.packs.get(pack)?.metadata?.label ?? pack}» porque se está mostrando traducido. Para modificarlo, o para aceptar la migración de CoC7, pon Foundry en inglés.`, { permanent: true });
    }
    return false;
}
for (const tipo of ['Actor', 'Item', 'ActiveEffect', 'RollTable', 'Macro', 'Scene']) {
    Hooks.on(`preUpdate${tipo}`, protegerPremium);
}

Hooks.once('babele.init', (babele) => {
    babele.register({
        module: MODULE_ID,
        lang: 'es',
        dir: 'compendium/es'
    });

    /**
     * Hechizos incluidos en los tomos (system.itemDocuments en CoC7).
     * Cada hechizo se traduce por su _id con la traducción del compendio de hechizos;
     * si no la tiene, con el bloque "spells" de la entrada del tomo.
     * CoC7 puede guardar cada elemento como objeto o como texto JSON: se respeta la forma.
     */
    babele.registerConverter('tomeSpells', (itemDocuments, spellTranslations) => {
        if (!Array.isArray(itemDocuments)) return itemDocuments;
        const spells = babele.translatedCompendiumFor(SPELLS_PACK);
        return itemDocuments.map((entry) => {
            const asString = typeof entry === 'string';
            let doc;
            try {
                doc = asString ? JSON.parse(entry) : entry;
            } catch {
                return entry;
            }
            if (doc?.type !== 'spell') return entry;
            const t = (spells?.hasTranslation(doc) ? spells.translationsFor(doc) : null)
                ?? spellTranslations?.[doc._id];
            if (!t) return entry;
            const translated = foundry.utils.deepClone(doc);
            if (t.name) translated.name = t.name;
            if (t.description && translated.system?.description) {
                translated.system.description.value = t.description;
            }
            return asString ? JSON.stringify(translated) : translated;
        });
    });
});
