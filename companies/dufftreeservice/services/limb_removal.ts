import fnum, { greatest_of } from '#lib/fnum.ts'
import round_estimate_price from '#lib/estimate_price_rounder.ts'
import { exact, is_boolean, object, one_of, type Validator } from '#lib/validator/json_validator.ts'
import type { OfferDescription, PricingResult } from '#companies/companies.js'
import inflation_calculator from './inflation_calculator.ts'
import type { NonEmptyArray } from '#lib/array.ts'
import { assert_never } from '#lib/assert.ts'

export const service_name = 'Limb removal'
export const structured_data_service_type = 'Tree Limb Removal'

const MINIMUM_PRICE = fnum('700')

type LimbDiameter = '1-3 inches' | '3-5 inches' | '6-9 inches' | '10-13 inches' | '14+ inches'
type SmallLimbDiameter = '1-3 inches' | '3-5 inches'

function assertSmallLimb(diameter: LimbDiameter): asserts diameter is SmallLimbDiameter {
	if (diameter !== '1-3 inches' && diameter !== '3-5 inches') {
		throw new Error(`Expected small limb when not climbing, got ${diameter}`)
	}
}

type DistanceFromGround = 'under 15 feet' | '15-20 feet' | 'higher than 20 feet'

export type LimbRemovalPricingArguments = {
	is_it_broken: boolean
	limb_diameter: LimbDiameter
	distance_from_ground: DistanceFromGround
	branches_over_something: boolean
	easy_to_haul_out: boolean
}

export const pricing = ({
	is_it_broken,
	limb_diameter,
	distance_from_ground,
	branches_over_something,
	easy_to_haul_out,
}: LimbRemovalPricingArguments): PricingResult => {
	const need_to_climb = !can_we_get_it_without_climbing({ distance_from_ground, limb_diameter })

	const base_price = fnum('300')
	const subtotal = base_price.plus(increase_price_based_just_on_size({ limb_diameter, need_to_climb }))

	const broken_branches_increase = is_it_broken
		? subtotal.times(cost_increase_ratio_for_broken_branches({ limb_diameter }))
		: fnum('0')

	const over_something_increase = branches_over_something
		? subtotal.times(cost_increase_ratio_if_its_over_something({ limb_diameter }))
		: fnum('0')

	const not_easy_to_haul_out_increase = easy_to_haul_out
		? fnum('0')
		: subtotal.times(cost_increase_ratio_if_its_not_easy_to_haul_out({ limb_diameter }))

	const total = subtotal
		.plus(broken_branches_increase)
		.plus(over_something_increase)
		.plus(not_easy_to_haul_out_increase)

	const original_price = greatest_of(MINIMUM_PRICE, total)
	const price_after_inflation = inflation_calculator(original_price)

	return {
		original_price,
		rounded_original_price: round_estimate_price(original_price),
		price_after_inflation,
		rounded_price_after_inflation: round_estimate_price(price_after_inflation),
	}
}

const can_we_get_it_without_climbing = ({
	distance_from_ground,
	limb_diameter,
}: {
	distance_from_ground: DistanceFromGround
	limb_diameter: LimbDiameter
}) => {
	if (distance_from_ground === 'under 15 feet') return limb_diameter === '1-3 inches' || limb_diameter === '3-5 inches'

	if (distance_from_ground === '15-20 feet') return limb_diameter === '1-3 inches'

	return false
}

const increase_price_based_just_on_size = ({
	limb_diameter,
	need_to_climb,
}: {
	limb_diameter: LimbDiameter
	need_to_climb: boolean
}) => {
	if (!need_to_climb) {
		assertSmallLimb(limb_diameter)

		if (limb_diameter === '1-3 inches') return fnum('0')
		if (limb_diameter === '3-5 inches') return fnum('150')

		return assert_never(limb_diameter)
	}

	// need_to_climb is true - all sizes are possible
	if (limb_diameter === '1-3 inches') return fnum('150')
	if (limb_diameter === '3-5 inches') return fnum('200')
	if (limb_diameter === '6-9 inches') return fnum('500')
	if (limb_diameter === '10-13 inches') return fnum('600')
	if (limb_diameter === '14+ inches') return fnum('1100')

	return assert_never(limb_diameter)
}

const cost_increase_ratio_for_broken_branches = ({ limb_diameter }: { limb_diameter: LimbDiameter }) => {
	if (limb_diameter === '3-5 inches') return fnum('0.15')

	if (limb_diameter === '6-9 inches') return fnum('0.25')

	if (limb_diameter === '10-13 inches') return fnum('0.3')

	if (limb_diameter === '14+ inches') return fnum('0.4')

	return fnum('0')
}

const cost_increase_ratio_if_its_over_something = ({ limb_diameter }: { limb_diameter: LimbDiameter }) => {
	if (limb_diameter === '3-5 inches') {
		return fnum('0.1')
	}

	if (limb_diameter === '6-9 inches' || limb_diameter === '10-13 inches') {
		return fnum('0.25')
	}

	if (limb_diameter === '14+ inches') {
		return fnum('0.4')
	}

	return fnum('0')
}

const cost_increase_ratio_if_its_not_easy_to_haul_out = ({ limb_diameter }: { limb_diameter: LimbDiameter }) => {
	if (limb_diameter === '6-9 inches') {
		return fnum('0.25')
	}

	if (limb_diameter === '10-13 inches') {
		return fnum('0.3')
	}

	if (limb_diameter === '14+ inches') {
		return fnum('0.4')
	}

	return fnum('0')
}

const limb_diameter_validator: Validator<LimbRemovalPricingArguments['limb_diameter']> = one_of(
	exact('1-3 inches' as const),
	exact('3-5 inches' as const),
	exact('6-9 inches' as const),
	exact('10-13 inches' as const),
	exact('14+ inches' as const),
)

const distance_from_ground_validator: Validator<LimbRemovalPricingArguments['distance_from_ground']> = one_of(
	exact('under 15 feet' as const),
	exact('15-20 feet' as const),
	exact('higher than 20 feet' as const),
)

export const validator: Validator<LimbRemovalPricingArguments> = object({
	is_it_broken: is_boolean,
	limb_diameter: limb_diameter_validator,
	distance_from_ground: distance_from_ground_validator,
	branches_over_something: is_boolean,
	easy_to_haul_out: is_boolean,
})

export const render_html = (args: LimbRemovalPricingArguments) => {
	return `
		<h2>${service_name}</h2>
		<p>Is the limb broken? <strong>${args.is_it_broken ? 'Yes' : 'No'}</strong></p>
		<p>How big around is it? <strong>${args.limb_diameter}</strong></p>
		<p>Distance from ground? <strong>${args.distance_from_ground}</strong></p>
		<p>Branches over something? <strong>${args.branches_over_something ? 'Yes' : 'No'}</strong></p>
		<p>Easy to haul out? <strong>${args.easy_to_haul_out ? 'Yes' : 'No'}</strong></p>
	`
}

export const default_pricing_args: LimbRemovalPricingArguments = {
	is_it_broken: false,
	limb_diameter: '3-5 inches',
	distance_from_ground: 'under 15 feet',
	branches_over_something: false,
	easy_to_haul_out: true,
}

export const structured_data_pricing_examples: NonEmptyArray<LimbRemovalPricingArguments> = [
	{
		is_it_broken: false,
		limb_diameter: '1-3 inches',
		distance_from_ground: 'under 15 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '6-9 inches',
		distance_from_ground: 'under 15 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '6-9 inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '10-13 inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '14+ inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: true,
		limb_diameter: '6-9 inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '6-9 inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: true,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '6-9 inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: false,
	},
	{
		is_it_broken: true,
		limb_diameter: '14+ inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '14+ inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: true,
		easy_to_haul_out: true,
	},
	{
		is_it_broken: false,
		limb_diameter: '14+ inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: false,
		easy_to_haul_out: false,
	},
	{
		is_it_broken: true,
		limb_diameter: '14+ inches',
		distance_from_ground: 'higher than 20 feet',
		branches_over_something: true,
		easy_to_haul_out: false,
	},
]

export const structured_data_example_argument_descriptions = (args: LimbRemovalPricingArguments): OfferDescription => {
	const qualifiers = [
		`${args.limb_diameter} limb`,
		args.distance_from_ground,
		...(args.is_it_broken ? ['broken'] : []),
		...(args.branches_over_something ? ['over structure'] : []),
		...(args.easy_to_haul_out ? [] : ['difficult haul-out']),
	]

	return {
		name: `Limb Removal (${qualifiers.join(', ')})`,
		description: `Limb diameter: ${args.limb_diameter}; height from ground: ${args.distance_from_ground}; broken limb: ${args.is_it_broken ? 'yes' : 'no'}; branches over structure: ${args.branches_over_something ? 'yes' : 'no'}; easy to haul out: ${args.easy_to_haul_out ? 'yes' : 'no'}`,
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
