import cmsBuild from '#cms-build-policy'
import { applyCmsBuildPolicy, applyCmsNewsPolicy } from '#shared/staging'

export function cmsRuntime(config: Parameters<typeof applyCmsBuildPolicy>[1]) {
  return applyCmsBuildPolicy(cmsBuild, config)
}

export function cmsNewsRuntime(config: Parameters<typeof applyCmsNewsPolicy>[1]) {
  return applyCmsNewsPolicy(cmsBuild, config)
}
