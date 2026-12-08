import path from 'node:path';
import { getUntrackedChanges } from 'workspace-tools';
import { bumpInMemory } from '../bump/bumpInMemory';
import { getChangedPackages } from '../changefile/getChangedPackages';
import { getDisallowedChangeTypes } from '../changefile/getDisallowedChangeTypes';
import { readChangeFiles } from '../changefile/readChangeFiles';
import { getMigrationIssues } from '../commands/migrate';
import { env } from '../env';
import { bulletedList } from '../logging/bulletedList';
import { getPackageGroups } from '../monorepo/getPackageGroups';
import { getPackageInfos, getRawPackageInfos } from '../monorepo/getPackageInfos';
import { getScopedPackages } from '../monorepo/getScopedPackages';
import { getPackagesToPublish } from '../publish/getPackagesToPublish';
import { validatePackageDependencies } from '../publish/validatePackageDependencies';
import { BeachballError } from '../types/BeachballError';
import type { ParsedOptions } from '../types/BeachballOptions';
import type { BumpInfo } from '../types/BumpInfo';
import type { ChangeCommandContext, CommandContext } from '../types/CommandContext';
import { areChangeFilesDeleted } from './areChangeFilesDeleted';
import { isValidAuthType } from './isValidAuthType';
import { isValidChangelogOptions } from './isValidChangelogOptions';
import { isValidChangeType } from './isValidChangeType';
import { isValidDependentChangeType } from './isValidDependentChangeType';
import { isValidGroupedPackageOptions, isValidGroupOptions } from './isValidGroupOptions';

export type ValidateOptions = {
  /**
   * If true, check whether change files are needed (and whether change files are deleted).
   */
  checkChangeNeeded?: boolean;
  /**
   * If true, don't error if change files are needed (just return `isChangeNeeded` true).
   * This is used by the `change` command.
   */
  allowMissingChangeFiles?: boolean;
  /**
   * If true, validate that the dependencies of any packages with change files are valid
   * (not private).
   */
  checkDependencies?: boolean;
};

type ValidationResult = {
  /** True if change files are needed. Always false if `validateOptions.checkChangeNeeded` wasn't true. */
  isChangeNeeded: boolean;
  /**
   * Context calculated during validation that can also be used by main command logic.
   * `bumpInfo` will only be set if `checkDependencies` was true and no changes were needed.
   * `changedPackages` will only be set if `checkChangeNeeded` was true.
   */
  context: CommandContext & ChangeCommandContext;
};

/**
 * Run validation of options, change files, and packages. Throws `BeachballError` if invalid.
 * If `validateOptions.checkChangeNeeded` is true, also check whether change files are needed.
 * @returns Various info retrieved during validation which is also needed by other functions.
 */
export function validate(parsedOptions: ParsedOptions, validateOptions: ValidateOptions): ValidationResult {
  const { options } = parsedOptions;
  const { allowMissingChangeFiles, checkChangeNeeded, checkDependencies } = validateOptions || {};

  console.log('\nValidating options and change files...');

  // Run the validation checks in stages and wait to exit until the end of the stage.
  // This provides more potentially useful info the user rather than hiding errors.
  let hasError = false;

  const logValidationError = (message: string) => {
    console.error(`ERROR: ${message}`);
    hasError = true;
  };

  const untracked = getUntrackedChanges({ cwd: options.path });

  if (untracked.length) {
    console.warn('WARN: There are untracked changes in your repository:\n' + bulletedList(untracked));
    !env.isCI && console.warn('Changes in these files will not trigger a prompt for change descriptions');
  }

  const rawPackageInfos = getRawPackageInfos(parsedOptions.options);
  const { updates: migrationUpdates } = getMigrationIssues({
    parsedOptions,
    rawPackageInfos,
    skipMigrations: [
      'changelogJson', // skip additional filesystem check
    ],
  });
  if (migrationUpdates.length) {
    logValidationError(`The following config updates are needed for v3:\n${bulletedList(migrationUpdates)}`);
  }

  const originalPackageInfos = getPackageInfos(parsedOptions, rawPackageInfos);

  // options.all and options.package are marked with .conflicts() in optionDefinitions.
  // TODO ideally options invalid for command should also be handled in parsing
  if (options.all && ['publish', 'sync', 'bump'].includes(options.command)) {
    // Error on this specific invalid usage because it may cause significant misunderstanding
    logValidationError(`"all" option is not supported for the "${options.command}" command`);
  } else if (options.package && ['publish', 'sync', 'bump', 'canary'].includes(options.command)) {
    // Error on this specific invalid usage because it may cause significant misunderstanding
    logValidationError(`"package" option is not supported for the "${options.command}" command`);
  } else if (options.package) {
    // TODO: combine with other package validation logic, including in getChangedPackages
    const packages = Array.isArray(options.package) ? options.package : [options.package];
    const invalidReasons: string[] = [];
    for (const pkg of packages) {
      if (!originalPackageInfos[pkg]) {
        invalidReasons.push(`"${pkg}" was not found`);
      } else if (originalPackageInfos[pkg].private) {
        invalidReasons.push(`"${pkg}" is marked as private`);
      }
    }
    if (invalidReasons.length) {
      logValidationError(`Invalid package(s) specified:\n${bulletedList(invalidReasons)}`);
    }
  }

  if (options.authType && !isValidAuthType(options.authType)) {
    logValidationError(`authType "${options.authType}" is not valid`);
  }

  if (typeof options.publishRoot === 'string' && path.isAbsolute(options.publishRoot)) {
    logValidationError('publishRoot must be a relative path when specified as a string');
  }

  if (options.command === 'publish' && options.token !== undefined) {
    if (options.token === '') {
      logValidationError(
        'token should not be an empty string. This usually indicates an incorrect variable name ' +
          'or forgetting to pass a secret into a workflow step.'
      );
    } else if (options.token.startsWith('$') && options.authType !== 'password') {
      logValidationError(
        `token appears to be a variable reference: "${options.token}" -- please check your workflow configuration.`
      );
    }
  }

  if (options.dependentChangeType && !isValidChangeType(options.dependentChangeType)) {
    logValidationError(`dependentChangeType "${options.dependentChangeType}" is not valid`);
  }

  if (options.type && !isValidChangeType(options.type)) {
    logValidationError(`Change type "${options.type}" is not valid`);
  }

  if (options.changelog && !isValidChangelogOptions(options.changelog)) {
    hasError = true; // the helper logs this
  }

  if (options.groups && !isValidGroupOptions(options.groups)) {
    hasError = true; // the helper logs this
  }

  // this exits the process if any package belongs to multiple groups
  const packageGroups = getPackageGroups(originalPackageInfos, options.path, options.groups);

  if (options.groups && !isValidGroupedPackageOptions(originalPackageInfos, packageGroups)) {
    hasError = true; // the helper logs this
  }

  const scopedPackages = getScopedPackages(options, originalPackageInfos);
  const changeSet = readChangeFiles(options, originalPackageInfos, scopedPackages);

  for (const { changeFile, change } of changeSet) {
    const disallowedChangeTypes = getDisallowedChangeTypes(
      change.packageName,
      originalPackageInfos,
      packageGroups,
      options
    );

    if (!change.type) {
      logValidationError(`Change type is missing in ${changeFile}`);
      hasError = true;
    } else if (!isValidChangeType(change.type)) {
      logValidationError(`Invalid change type detected in ${changeFile}: "${change.type}"`);
      hasError = true;
    } else if (disallowedChangeTypes?.includes(change.type)) {
      logValidationError(`Disallowed change type detected in ${changeFile}: "${change.type}"`);
      hasError = true;
    }

    if (
      change.dependentChangeType !== undefined &&
      !isValidDependentChangeType(change.dependentChangeType, disallowedChangeTypes)
    ) {
      logValidationError(`Invalid dependentChangeType detected in ${changeFile}: "${change.dependentChangeType}"`);
      hasError = true;
    }
  }

  if (hasError) {
    // If any of the above basic checks failed, it doesn't make sense to check if change files are needed
    throw new BeachballError('Validation failed', { alreadyLogged: true });
  }

  let isChangeNeeded = false;
  let changedPackages: string[] | undefined;

  if (checkChangeNeeded) {
    changedPackages = getChangedPackages(options, originalPackageInfos, scopedPackages);
    isChangeNeeded = changedPackages.length > 0;
    if (isChangeNeeded) {
      const message = options.all
        ? 'Considering the following packages due to --all'
        : options.package
          ? 'Considering the specific --package'
          : 'Found changes in the following packages';
      console.log(`${message}:\n${bulletedList([...changedPackages].sort())}`);
    }

    if (isChangeNeeded && !allowMissingChangeFiles) {
      logValidationError('Change files are needed!');
      console.error(options.changehint);
      throw new BeachballError('Validation failed: change files are needed', { alreadyLogged: true });
    }

    if (options.disallowDeletedChangeFiles && areChangeFilesDeleted(options)) {
      logValidationError('Change files must not be deleted!');
      throw new BeachballError('Validation failed: change files were deleted', { alreadyLogged: true });
    }
  }

  let bumpInfo: BumpInfo | undefined;
  if (!isChangeNeeded && checkDependencies && changeSet.length) {
    console.log('\nValidating package dependencies...');
    // Unfortunately, to get full info about which dependents would be bumped, it's probably necessary
    // to calculate the full bump info.
    bumpInfo = bumpInMemory(options, { originalPackageInfos, packageGroups, changeSet, scopedPackages });
    const packagesToPublish = getPackagesToPublish(bumpInfo);

    if (!validatePackageDependencies(packagesToPublish, bumpInfo.packageInfos)) {
      logValidationError(`One or more published packages depend on an unpublished package!

Consider one of the following solutions:
- If the unpublished package should be published, remove \`"private": true\` from its package.json.
- If it should NOT be published, verify that it is only listed under devDependencies of published packages.
`);
      throw new BeachballError('Validation failed: invalid package dependencies', { alreadyLogged: true });
    }
  }

  console.log();

  return {
    isChangeNeeded,
    context: { originalPackageInfos, packageGroups, scopedPackages, changeSet, changedPackages, bumpInfo },
  };
}
