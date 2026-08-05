import * as assert from 'assert';
import * as vscode from 'vscode';
import { checkVersion, groupRulesById, isVsCodeOwnedConfig, parseExtensionRule } from '../../utils';
import { ExtensionRule } from '../../types';

const SOURCE = '/workspace/.vscode/extensionsVersionCheck.jsonc';

function parsedRule(entry: string): ExtensionRule {
	const parsed = parseExtensionRule(entry, SOURCE);
	assert.strictEqual(parsed.ok, true, `Expected "${entry}" to be valid`);
	return (parsed as { ok: true, rule: ExtensionRule }).rule;
}

suite('parseExtensionRule', () => {
	test('parses an entry without a version range', () => {
		const rule = parsedRule('formulahendry.auto-complete-tag');
		assert.strictEqual(rule.id, 'formulahendry.auto-complete-tag');
		assert.strictEqual(rule.range, undefined);
		assert.strictEqual(rule.source, SOURCE);
	});

	test('parses all documented range styles', () => {
		const ranges = ['0.1.0', '>=0.1.1', '<0.2.0', '0.1 - 0.9', '0.*', '~0.1.0', '^0.1.0'];
		ranges.forEach(range => {
			const rule = parsedRule(`formulahendry.auto-complete-tag@${range}`);
			assert.strictEqual(rule.id, 'formulahendry.auto-complete-tag');
			assert.strictEqual(rule.range, range);
		});
	});

	test('splits on the first "@" only', () => {
		const rule = parsedRule('publisher.name@>=1.0.0 <2.0.0');
		assert.strictEqual(rule.id, 'publisher.name');
		assert.strictEqual(rule.range, '>=1.0.0 <2.0.0');
	});

	test('rejects an invalid range instead of silently treating it as "no match"', () => {
		const parsed = parseExtensionRule('publisher.name@not-a-range', SOURCE);
		assert.strictEqual(parsed.ok, false);
	});

	test('rejects an empty range', () => {
		assert.strictEqual(parseExtensionRule('publisher.name@', SOURCE).ok, false);
	});

	test('rejects entries without an extension id', () => {
		assert.strictEqual(parseExtensionRule('', SOURCE).ok, false);
		assert.strictEqual(parseExtensionRule('   ', SOURCE).ok, false);
		assert.strictEqual(parseExtensionRule('@^1.0.0', SOURCE).ok, false);
	});
});

suite('checkVersion', () => {
	test('detects a satisfied range', () => {
		assert.strictEqual(checkVersion('1.2.3', '^1.0.0'), 'satisfied');
	});

	test('detects an unsatisfied range', () => {
		assert.strictEqual(checkVersion('2.0.0', '^1.0.0'), 'not-satisfied');
	});

	test('reports a non SemVer version instead of claiming a mismatch', () => {
		assert.strictEqual(checkVersion('2024.1', '^1.0.0'), 'invalid-version');
	});

	test('matches VSCode pre-release versions, which use an odd minor number', () => {
		// VSCode extensions can not use SemVer pre-release tags, the marketplace only accepts x.y.z
		assert.strictEqual(checkVersion('1.1.7', '^1.0.0'), 'satisfied');
		assert.strictEqual(checkVersion('1.1.7', '~1.2.0'), 'not-satisfied');
	});
});

suite('groupRulesById', () => {
	test('groups rules of the same extension, case insensitive', () => {
		const rules = [
			parsedRule('Publisher.Name@^1.0.0'),
			parsedRule('publisher.name@<1.5.0'),
			parsedRule('other.extension'),
		];
		const grouped = groupRulesById(rules);
		assert.strictEqual(grouped.size, 2);
		assert.strictEqual(grouped.get('publisher.name')?.length, 2);
		assert.strictEqual(grouped.get('other.extension')?.length, 1);
	});
});

suite('isVsCodeOwnedConfig', () => {
	test('treats the VSCode owned files as owned by VSCode', () => {
		assert.strictEqual(isVsCodeOwnedConfig(vscode.Uri.file('/p/.vscode/extensions.json')), true);
		assert.strictEqual(isVsCodeOwnedConfig(vscode.Uri.file('/p/project.code-workspace')), true);
	});

	test('treats our own files as ours', () => {
		assert.strictEqual(isVsCodeOwnedConfig(vscode.Uri.file('/p/.vscode/extensionsVersionCheck.json')), false);
		assert.strictEqual(isVsCodeOwnedConfig(vscode.Uri.file('/p/.vscode/extensionsVersionCheck.jsonc')), false);
	});
});
