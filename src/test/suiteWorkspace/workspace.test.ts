import * as assert from 'assert';
import * as vscode from 'vscode';
import { getExtensionsJson } from '../../utils';

suite('Workspace File Test Suite', () => {
	test('runs inside a .code-workspace based workspace', () => {
		assert.ok(vscode.workspace.workspaceFile, 'Expected a workspace file to be open');
	});

	test('merges the extensions section of the .code-workspace file with all config files', async () => {
		const configs = await getExtensionsJson();

		// Same 3 config files as the folder-based suite (12 unwanted, 2 recommendations)
		// plus the "extensions" section of exampleProject.code-workspace (1 unwanted)
		assert.strictEqual(configs.recommendations.length, 2);
		assert.strictEqual(configs.unwantedRecommendations.length, 13);
		assert.ok(
			configs.unwantedRecommendations.includes('ms-vscode.vscode-typescript-tslint-plugin'),
			'unwantedRecommendations from the .code-workspace file are missing',
		);
	});
});
