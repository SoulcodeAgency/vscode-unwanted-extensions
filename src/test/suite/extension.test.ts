import * as assert from 'assert';
import * as vscode from 'vscode';
import { getExtensionsJson } from '../../utils';

suite('Extension Test Suite', () => {
	test('extension is present and activates', async () => {
		const extension = vscode.extensions.getExtension('Soulcode.vscode-unwanted-extensions');
		assert.ok(extension, 'Extension not found');
		await extension.activate();
		assert.strictEqual(extension.isActive, true);
	});

	test('registers the checkPackages command', async () => {
		const commands = await vscode.commands.getCommands(true);
		assert.ok(
			commands.includes('vscode-unwanted-extensions.checkPackages'),
			'Command "vscode-unwanted-extensions.checkPackages" is not registered',
		);
	});

	test('discovers and merges all configuration files of the example workspace', async () => {
		const configs = await getExtensionsJson();

		// exampleProject contains 3 config sources:
		// .vscode/extensions.json (1 unwanted, 1 recommendation)
		// .vscode/extensionsVersionCheck.jsonc (7 unwanted with version ranges)
		// exampleSubProject/.vscode/extensions.json (3 unwanted, 1 recommendation)
		assert.strictEqual(configs.recommendations.length, 2);
		assert.strictEqual(configs.unwantedRecommendations.length, 11);

		assert.ok(configs.unwantedRecommendations.includes('Vue.volar'));
		assert.ok(configs.unwantedRecommendations.includes('formulahendry.auto-complete-tag@0.1.0'));
		assert.ok(configs.unwantedRecommendations.includes('formulahendry.auto-complete-tag@^0.1.0'));
		assert.ok(configs.unwantedRecommendations.includes('octref.vetur'));
		assert.ok(configs.unwantedRecommendations.includes('vscode.typescript-language-features'));
	});
});
