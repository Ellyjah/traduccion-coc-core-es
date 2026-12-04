const MODULE_ID = 'traduccion-coc-core-es';
const SPELLS_PACK = 'cha-coc-fvtt-en-keeperitems.spells';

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
