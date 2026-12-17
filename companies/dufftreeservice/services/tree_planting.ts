import fnum from '#lib/fnum.ts'
import round_estimate_price from '#lib/estimate_price_rounder.ts'
import { exact, is_number, object, one_of, type Validator } from '#lib/validator/json_validator.ts'
import type { FinancialNumber } from 'financial-number'
import type { OfferDescription, PricingResult } from '#companies/companies.js'
import inflation_calculator from './inflation_calculator.ts'
import type { NonEmptyArray } from '#lib/array.ts'

export const service_name = 'Tree Planting'
export const structured_data_service_type = 'Tree Planting'

type TreeSize = '1 gallon' | '3 gallons' | '7 gallons' | '15 gallons'

export type TreePlantingPricingArguments = {
	tree_size: TreeSize
	number_of_trees: number
}

export const pricing = ({ tree_size, number_of_trees }: TreePlantingPricingArguments): PricingResult => {
	const base_price_per_tree = get_base_price_per_tree(tree_size)
	const discount_ratio = get_discount_ratio(number_of_trees)

	const original_price = base_price_per_tree
		.times(fnum(number_of_trees.toString()))
		.times(fnum('1').minus(discount_ratio))

	const price_after_inflation = inflation_calculator(original_price)

	return {
		original_price,
		rounded_original_price: round_estimate_price(original_price),
		price_after_inflation,
		rounded_price_after_inflation: round_estimate_price(price_after_inflation),
	}
}

const get_base_price_per_tree = (tree_size: TreeSize): FinancialNumber => {
	const price_map: Record<TreeSize, string> = {
		'1 gallon': '100',
		'3 gallons': '186',
		'7 gallons': '435',
		'15 gallons': '705',
	}

	return fnum(price_map[tree_size])
}

const get_discount_ratio = (number_of_trees: number): FinancialNumber => {
	if (number_of_trees === 1) return fnum('0')
	if (number_of_trees === 2) return fnum('0.12')
	if (number_of_trees === 3) return fnum('0.18')
	if (number_of_trees === 4) return fnum('0.21')
	if (number_of_trees === 5) return fnum('0.22')
	if (number_of_trees >= 6) return fnum('0.23')

	return fnum('0')
}

const tree_size_validator: Validator<TreePlantingPricingArguments['tree_size']> = one_of(
	exact('1 gallon' as const),
	exact('3 gallons' as const),
	exact('7 gallons' as const),
	exact('15 gallons' as const),
)

export const validator: Validator<TreePlantingPricingArguments> = object({
	tree_size: tree_size_validator,
	number_of_trees: is_number,
})

export const render_html = (args: TreePlantingPricingArguments) => {
	return `
		<h2>${service_name}</h2>
		<p>Tree size: <strong>${args.tree_size}</strong></p>
		<p>Number of trees: <strong>${args.number_of_trees}</strong></p>
	`
}

export const default_pricing_args: TreePlantingPricingArguments = {
	tree_size: '3 gallons',
	number_of_trees: 1,
}

export const structured_data_pricing_examples: NonEmptyArray<TreePlantingPricingArguments> = [
	{ tree_size: '1 gallon', number_of_trees: 1 },
	{ tree_size: '3 gallons', number_of_trees: 1 },
	{ tree_size: '7 gallons', number_of_trees: 1 },
	{ tree_size: '15 gallons', number_of_trees: 1 },
	{ tree_size: '7 gallons', number_of_trees: 3 },
	{ tree_size: '7 gallons', number_of_trees: 6 },
]

export const structured_data_example_argument_descriptions = (args: TreePlantingPricingArguments): OfferDescription => {
	const tree_label = args.number_of_trees === 1 ? 'tree' : 'trees'

	return {
		name: `${service_name} (${args.number_of_trees} ${tree_label}, ${args.tree_size})`,
		description:
			args.number_of_trees === 1
				? `Container size: ${args.tree_size}; quantity: 1 tree`
				: `Container size: ${args.tree_size}; quantity: ${args.number_of_trees} trees (includes multi-tree discount)`,
	}
}

export default {
	pricing,
	validator,
	service_name,
	structured_data_service_type,
	render_html,
	default_pricing_args,
	structured_data_pricing_examples,
	structured_data_example_argument_descriptions,
} as const
