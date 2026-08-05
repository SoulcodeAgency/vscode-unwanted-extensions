/**
 * Raw shape of a configuration file, as written by the user.
 * All properties are optional, a file may define only one of them (or none).
 */
export type Configs = {
  recommendations?: string[];
  unwantedRecommendations?: string[];
  extensions?: Configs;
};

/**
 * A single parsed configuration entry, like `publisher.name` or `publisher.name@^1.0.0`
 */
export type ExtensionRule = {
  /** The entry as written in the configuration file */
  raw: string;
  /** The extension id, like `publisher.name` */
  id: string;
  /** The SemVer range, if the entry defines one */
  range?: string;
  /** Path of the configuration file this rule was defined in */
  source: string;
};

/**
 * Result of parsing a single entry.
 * Invalid entries are reported instead of being silently ignored.
 */
export type ParsedRule =
  | { ok: true, rule: ExtensionRule }
  | { ok: false, error: string };

/** All rules collected from all configuration files */
export type ExtensionRules = {
  recommendations: ExtensionRule[];
  unwantedRecommendations: ExtensionRule[];
};

/**
 * Result of comparing an installed version against a configured range.
 * `invalid-version` means the installed version is not a valid SemVer version,
 * in which case no reliable statement can be made.
 */
export type VersionMatch = 'satisfied' | 'not-satisfied' | 'invalid-version';
