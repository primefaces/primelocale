import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('translates missing labels without changing the shape of a locale', t => {
    const dir = mkdtempSync(join(tmpdir(), 'primelocale-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const source = {
        firstDayOfWeek: 1,
        showMonthAfterYear: false,
        dayNames: ['Sunday', 'Monday'],
        aria: { close: 'Close' },
        fileSizeTypes: ['B', 'KB'],
        cancel: 'Cancel'
    };
    writeFileSync(join(dir, 'en.json'), JSON.stringify({ en: source }));
    writeFileSync(join(dir, 'fr.json'), JSON.stringify({ fr: { cancel: 'Annuler' } }));

    const script = new URL('./script-translate.cjs', import.meta.url);
    const run = spawnSync(process.execPath, ['-e', `
        global.fetch = async (_, { body }) => {
            const { q } = JSON.parse(body);
            if (typeof q !== 'string' && !Array.isArray(q)) throw new Error('Invalid query');
            const translations = [q].flat().map(text => ({ translatedText: 'fr:' + text }));
            return { json: async () => ({ data: { translations } }) };
        };
        require(process.argv[1]);
    `, fileURLToPath(script)], { cwd: dir, encoding: 'utf8' });

    assert.equal(run.status, 0, run.stderr);
    const { fr } = JSON.parse(readFileSync(join(dir, 'fr.json'), 'utf8'));
    assert.deepEqual(fr, {
        ...source,
        dayNames: ['fr:Sunday', 'fr:Monday'],
        aria: { close: 'fr:Close' },
        cancel: 'Annuler'
    });
});
