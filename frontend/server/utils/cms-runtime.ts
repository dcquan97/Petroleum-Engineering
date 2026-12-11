import cmsBuild from '#cms-build-policy'
import { applyCmsBuildPolicy } from '#shared/staging'

export function cmsRuntime(config: Parameters<typeof applyCmsBuildPolicy>[1]) {
  return applyCmsBuildPolicy(cmsBuild, config)
}
