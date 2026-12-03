import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {finalizePresentation} from 'file:///C:/Users/Li/.codex/plugins/cache/openai-primary-runtime/presentations/26.1112.11217/skills/presentations/container_tools/artifact_tool_utils.mjs';
const skill='C:/Users/Li/.codex/plugins/cache/openai-primary-runtime/presentations/26.1112.11217/skills/presentations';
const root='D:/chatbi_medical/ppt-refine-v4';
const source='C:/Users/Li/Desktop/智能问数产品介绍-定位与场景优化版.pptx';
console.log(await finalizePresentation({workspaceDir:root,candidatePath:root+'/candidate.pptx',finalPath:root+'/output/智能问数产品介绍-定位拆分与叙事优化版.pptx',pythonExecutable:'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1112-737-0_26.1112.737.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe',integrityValidatorPath:skill+'/container_tools/inspect_presentation_package_integrity.py',layoutValidatorPath:skill+'/container_tools/inspect_presentation_layout_geometry.py',layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit','--require-native-table-slide','9'],explicitTotalSlideCount:12,requiredNativeTableOwnerSlides:[9],fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:source,referenceSha256:createHash('sha256').update(await fs.readFile(source)).digest('hex')},verifyArtifactToolImport:true,receiptPath:root+'/validation.json'}));

