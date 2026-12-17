import { mkdir, writeFile } from 'fs/promises'
import { dirname, join } from 'path'
import { companies } from '#companies/index.ts'
import type { Service } from '#companies/companies.js'
import { for_each_parallel } from '#lib/array.ts'
import { render_service_metadata_html_snippet } from '#lib/metadata/generate_service_metadata.ts'

const get_arg_value = (flag: string): string | null => {
	const flag_index = process.argv.indexOf(flag)
	return flag_index === -1 ? null : (process.argv[flag_index + 1] ?? null)
}

const output_dir = get_arg_value('--out') ?? 'build/embed'

console.log('Generating service metadata snippets...')

await for_each_parallel(Object.entries(companies), async ([company_slug, company]) => {
	await for_each_parallel<[string, Service<any>]>(Object.entries(company.services), async ([service_slug, service]) => {
		const output_path = join(output_dir, company_slug, `${service_slug}.metadata.txt`)
		await mkdir(dirname(output_path), { recursive: true })
		await writeFile(output_path, render_service_metadata_html_snippet({ company, service }))

		console.log(`  ${output_path}`)
	})
})

console.log('Service metadata snippets generated')
