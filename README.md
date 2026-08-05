# Unwanted extensions

## 🧾Description

This extensions notifies developers about extensions which are not recommended for a specific workspaces.  

> For example: You want to tell your team mates, that a specific package or version of an extension should be disabled.

Because of VSCode limitations, it's not possible to do it automatically, but we instead show a warning and lead the developer to the mentioned extensions, whenever he opens a project.

More details can be read in this [👀 blog post](https://www.garaio.com/blog/vscode-extensions-unwanted-recommendations).

## ↗️Successor

[Unwanted extensions](https://marketplace.visualstudio.com/items?itemName=Soulcode.vscode-unwanted-extensions) is the continuation of the previous extension ~~[Unwanted Recommendations](https://marketplace.visualstudio.com/items?itemName=GARAIOAG.garaio-vscode-unwanted-recommendations)~~ which is not maintained anymore. It's just a new publisher, still the same maintainer.

## 🚧 VS Code situation

The VSCode Team introduced **profiles**, which went into a good direction and might be the solution in the future for that. But still, there seems to be issues or unsupported details, like

* **Deprecating** specific extensions for a workspace
* Also handling **SemVer** with extensions is a topic

Until then, it's not easy to handle it. This extension tries to improve the experience for developers.

## 🧩 Features

### Define unwanted extensions

This extension allows you to put unwanted extensions, into the already existing `.vscode/extensions.json` file, which already seems to kind of support the property `unwantedRecommendations`. Simply put your vscode extension id's in this array.

Following is a possible example for using **`Volar`**, and check for disabled `Vetur`, `Typescript Vue Plugin` amd `(@builtin) Typescript Language Features`:

```json
{
    "recommendations": [
        "vue.volar"
    ],
    "unwantedRecommendations": [
        "vscode.typescript-language-features",
        "octref.vetur",
        "vue.vscode-typescript-vue-plugin"
    ]
}
```

> Note: Within `.vscode/extensions.json` this extension is only handling the `unwantedRecommendations`, as the `recommendations` are already handled by **VSCode**.  
> If you want version ranges for your `recommendations`, see [Recommend extensions by version numbers](#-recommend-extensions-by-version-numbers) below.

### 🆕Exclude extensions by Version numbers

If you want to mark a specific version or range of versions as deprecated for your workspace, you can now add the unwanted extensions to the following file, including the semver version range:

> ⚠️ The original `.vscode/extensions.json` does not support version numbers!  
> Therefor you might want to migrate (copy/paste) your `"unwantedRecommendations"` to the new file

Create a file `.vscode/extensionsVersionCheck.json`, or if you need comments in there, use `.jsonc`.

#### Example: `.vscode/extensionsVersionCheck.jsonc`

> ℹ️ The `recommendations` field is supported **within this file only**.
> See [Recommend extensions by version numbers](#-recommend-extensions-by-version-numbers) below.

```jsonc
{
    "unwantedRecommendations": [
        // Mention the extension id and the version you want to use, it's enough to have 1 single definition.
        // However you can also mention the same extension id multiple times with different versions if you preffer.
        // We will report only the last matching rule which matches with the installed extension's version.
        // 
        // Exact version: You can specify an exact version like 1.0.0.
        "formulahendry.auto-complete-tag@0.1.0",
        // Greater than or equal to: You can specify a version greater than or equal to a certain version using >=, like >=1.0.0.
        "formulahendry.auto-complete-tag@>=0.1.1",
        // Less than: You can specify a version less than a certain version using <, like <2.0.0.
        "formulahendry.auto-complete-tag@<0.2.0",
        // Hyphen Ranges: You can specify a range of versions using -, like 1.0.0 - 2.0.0. This would include versions greater than or equal to 1.0.0 and less than or equal to 2.0.0.
        "formulahendry.auto-complete-tag@0.1 - 0.9",
        // Wildcard Ranges: You can specify a range of versions using *, like 1.0.* or 1.*. This would include all versions that start with 1.0. or 1. respectively.
        "formulahendry.auto-complete-tag@0.*",
        // Tilde Ranges: You can specify a range of versions using ~, like ~1.0.0. This would include all versions >=1.0.0 and <1.1.0.
        "formulahendry.auto-complete-tag@~0.1.0",
        // Caret Ranges: You can specify a range of versions using ^, like ^1.0.0. This would include versions >=1.0.0 and <2.0.0.
        "formulahendry.auto-complete-tag@^0.1.0"
    ]
}
```

* It supports SemVer ranges
* The above are all just examples, you should only need to define 1 rule
* However you can feel free to add multiple rules per extension if you need to
* There will be a maximum of 1 notification per extension
* If you save it as `.json`, make sure to remove all the comments

### 🆕Recommend extensions by version numbers

You can also define `recommendations` with version ranges, to tell your team which version of an extension your workspace expects.

> ⚠️ This only works within our own file `.vscode/extensionsVersionCheck.json` (or `.jsonc`).  
> The `recommendations` of `.vscode/extensions.json` and of your `***.code-workspace` file belong to **VSCode** and are ignored by this extension, otherwise we would just duplicate the recommendation prompt VSCode already shows. Version numbers would not work there either, because `publisher.name@^1.0.0` is simply an unknown extension id for VSCode.

#### Example: `.vscode/extensionsVersionCheck.jsonc`

```jsonc
{
    "recommendations": [
        // Without a version: reported if the extension is not installed (or disabled for this workspace)
        "Soulcode.vscode-unwanted-extensions",
        // With a version range: reported if the installed version does NOT match
        "formulahendry.auto-rename-tag@^0.1.0",
        // If you define the same extension multiple times, ALL ranges have to match
        "formulahendry.auto-rename-tag@>=0.1.5"
    ]
}
```

**Note that the logic is inverted** compared to `unwantedRecommendations`:

| Field | Version range describes | We warn when |
| ----- | ----------------------- | ------------ |
| `unwantedRecommendations` | the version you do **not** want | the installed version **matches** |
| `recommendations` | the version you **want** | the installed version does **not** match, or the extension is missing |

#### ⚠️ Careful with `^` and `~` ranges

VSCode extensions can not use SemVer pre-release tags like `1.2.0-beta`, the marketplace only accepts `x.y.z`.
Instead, many extensions publish pre-releases using an **odd minor version number** (see [VERSIONING.md](VERSIONING.md)).

This means `@^1.0.0` will also match `1.1.7`, which is a **pre-release** build. If you only want stable releases, pin the even minor version explicitly:

```jsonc
"publisher.name@~1.2.0"          // only 1.2.x
"publisher.name@>=1.2.0 <1.3.0"  // same, written out
```

#### Invalid definitions

If a version range can not be parsed (for example a typo like `@^1.0.o`), the entry is **ignored** and reported in the logs.
We do not report it as a version mismatch, because that would look like a problem with your installed extension instead of a problem in the configuration.

### 🆕 Logs

You can check the logs if you need more details, what is happening during the checks: `VSCode -> OUTPUT -> Unwanted extensions`

## ▶️ Run the check manually

This extensions runs automatically when you open your project including the one of the configuration files.  
You can also execute the check manually, using the vscode **command**

* `Check for unwanted extensions`

## ❗ Requirements

`.vscode/extensions.json` should contain the list of unwanted extensions within the `unwantedRecommendations` property.  
This file does not support version numbers. See above for details.

### Version numbers

Version numbers are only supported within the `.vscode/extensionsVersionCheck.json` (or `.jsonc`) file.

### Workspaces / Multi-root workspaces

You can use the above approach if you are running a workspace.
Just place the `.vscode/extensions.json` file into your workspace root directory.

Alternatively you can also put the unwanted extensions within your `***.code-workspace` file.

```json
{
 "extensions": {
  "unwantedRecommendations": [
   "octref.vetur",
  ]
 }
}
```

## 🗒️ Behind the scene

What does this extension exactly do?

* When opening the folder/workspace, this extension will *automatically* run if the `.vscode/extensions.json` (or `.vscode/extensionsVersionCheck.json`) file exists.
* If there are any `unwantedRecommendations`, it will go through them and check if the `extension` is enabled.
* It will consider the defined version number as SEMVER, if no version number is defined, it will just look for the extension
* If the extension is **enabled**, (and the version number matches) it will show a warning message including an info to disabled the extension manually.
* If there are any `recommendations` within our own configuration file, it will check if those extensions are installed in a matching version, and report the ones which are missing or in a non matching version.
* After all extensions are checked, a popup will ask to show all extensions in the extension-gallery.

> ⚠️ VSCode only exposes **enabled** extensions to us. We therefore can not distinguish between an extension which is *not installed* and one which is *disabled for this workspace*, and the messages are worded accordingly.

After the user disabled manually all unwanted extensions, the workspace should be configured as wanted, even after restarts/reboots the extensions will not get enabled automatically. (until you manually enable them again)

## 🖼️ Screenshots

### If `unwantedRecommendations` are defined

1. When opening a project, this extension checks all configured `unwantedRecommendations` and reports the still enabled extensions:
![image](https://user-images.githubusercontent.com/840929/211357086-5c4428ac-d849-4fd4-b178-68e84a513e0b.png)

1. After click "yes" on the provided popup, it will bring you to the extensions, to disable them manually: (list will be already filtered to the specific extensions)
![image](https://user-images.githubusercontent.com/840929/211357256-536e539e-c6e0-4e3a-9419-a9412304faf2.png)

1. You / the user can now disable the extensions manually - preferably using the **Disable (Workspace)** action
![image](https://user-images.githubusercontent.com/840929/211357536-c6de209c-f52d-4ff8-b1b8-5e5349de04b0.png)

1. On the next restart/reload of vscode, the extension will check again and notify that all is fine (if all `unwantedRecommendations`-extensions are disabled)
![image](https://user-images.githubusercontent.com/840929/211357704-63f4c7f0-f393-4155-abe7-0798f3d5fe77.png)

----

### No unwanted extensions defined

Further when there is no extension defined as `unwantedRecommendations`, this extension will show the following information:

1. When manually checking using the **command** (see below) and no `extensions.json` file exist:
![image](https://user-images.githubusercontent.com/840929/211356852-d2d72204-4ae8-4514-a86b-e5ac5660d2b6.png)

1. No `unwantedRecommendations` configured within `extension.json`
![image](https://user-images.githubusercontent.com/840929/211356601-e160749a-4da4-4fe9-8ec1-c6f35639f93e.png)

## 🎉 Sponsors

Current maintenance and improvements are sponsored by [Soulcode](https://soulcode.agency).  

[<img src="https://raw.githubusercontent.com/SoulcodeAgency/vscode-unwanted-extensions/develop/img/soulcode-logo.png" width="400" alt="Soulcode logo" />](https://soulcode.agency)

The extension is developed by [Fabian Gander aka Cyclodex](https://github.com/Cyclodex).  
The initial version was sponsored by [GARAIO AG](https://www.garaio.com).

Thanks a lot!
