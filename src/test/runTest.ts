import * as path from 'path';

import { runTests } from '@vscode/test-electron';

async function main() {
	try {
		// The folder containing the Extension Manifest package.json
		// Passed to `--extensionDevelopmentPath`
		const extensionDevelopmentPath = path.resolve(__dirname, '../../');

		// Run 1: open the example project folder so the tests run against a real
		// workspace containing all supported configuration file variants
		await runTests({
			extensionDevelopmentPath,
			extensionTestsPath: path.resolve(__dirname, './suite/index'),
			launchArgs: [
				path.resolve(extensionDevelopmentPath, 'exampleProject'),
				'--disable-workspace-trust',
			],
		});

		// Run 2: open the .code-workspace file to cover the multi-root workspace
		// variant including the "extensions" section of the workspace file
		await runTests({
			extensionDevelopmentPath,
			extensionTestsPath: path.resolve(__dirname, './suiteWorkspace/index'),
			launchArgs: [
				path.resolve(extensionDevelopmentPath, 'exampleProject', 'exampleProject.code-workspace'),
				'--disable-workspace-trust',
			],
		});
	} catch (err) {
		console.error('Failed to run tests');
		process.exit(1);
	}
}

main();
