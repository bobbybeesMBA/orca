import { z } from 'zod'
import { OptionsParams } from './structured-agent-session-params'

// `null` clears the color. The host normalizes the hex itself.
export const ColorParams = OptionsParams.extend({
  color: z.string().min(1).max(64).nullable()
}).strict()
