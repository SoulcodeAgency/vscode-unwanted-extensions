import * as assert from 'assert';
import * as vscode from 'vscode';
import { getExtensionsJson } from '../../utils';

async function waitUntil(condition: () => boolean, timeoutMs: number): Promise<void> {
	const start = Date.now();
	while (!condition()) {
		if (Date.now() - start > timeoutMs) {
			throw new Error(`Timed out after ${timeoutMs}ms waiting for condition`);
		}
		await new Promise(resolve => setTimeout(resolve, 50));
	}
}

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

	test('running the check triggers a warning notification for an enabled unwanted extension', async () => {
		// The example workspace lists "vscode.typescript-language-features", a built-in
		// extension that is enabled in the test instance - the only unwanted entry that is.
		const shownWarnings: string[] = [];
		const originalShowWarning = vscode.window.showWarningMessage;
		const originalShowInformation = vscode.window.showInformationMessage;

		(vscode.window as any).showWarningMessage = (message: string) => {
			shownWarnings.push(message);
			return Promise.resolve(undefined);
		};
		// Auto-dismiss the modal summary dialog so the check flow cannot block
		(vscode.window as any).showInformationMessage = () => Promise.resolve(undefined);

		try {
			await vscode.commands.executeCommand('vscode-unwanted-extensions.checkPackages');
			await waitUntil(() => shownWarnings.length > 0, 10000);

			assert.strictEqual(shownWarnings.length, 1);
			assert.ok(
				shownWarnings[0].includes('(vscode.typescript-language-features)'),
				`Expected warning about vscode.typescript-language-features, got: ${shownWarnings[0]}`,
			);
			assert.ok(shownWarnings[0].startsWith('Its recommended to disable'));
		} finally {
			(vscode.window as any).showWarningMessage = originalShowWarning;
			(vscode.window as any).showInformationMessage = originalShowInformation;
		}
	});
});
