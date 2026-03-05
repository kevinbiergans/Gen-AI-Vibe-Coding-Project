
import type { Submission, ClassifiedItem, AIClassification, PriceBreakdown } from '../types';

const isChargeable = (condition: AIClassification['condition_hint']): boolean => {
    return ['Fair (visible wear)', 'Poor (damaged)', 'Unknown'].includes(condition);
};

// Determines the price tier based on the item's characteristics
const getItemPriceTier = (item: ClassifiedItem): { tier: string, price: number } => {
    const { category, subtype, handling_flag } = item.classification;
    const isTwoPerson = handling_flag.includes('two-person');

    // Extra-Large/Complex Tier
    if (category === 'Couch' || subtype === 'sectional' || category === 'Beds') {
        return { tier: 'Extra-Large Item', price: 125.00 };
    }
    // Large/Difficult Tier
    if (category === 'Loveseat' || category === 'Storage' || (category === 'Tables' && subtype.includes('dining')) || isTwoPerson) {
         return { tier: 'Large Item', price: 85.00 };
    }
    // Medium/Standard Tier
    if (category === 'Chair' && subtype === 'armchair' || (category === 'Office' && subtype === 'desk') || subtype === 'coffee table') {
         return { tier: 'Medium Item', price: 50.00 };
    }
    // Small/Easy Tier
    return { tier: 'Small Item', price: 25.00 };
};


export const calculateItemPrice = (item: ClassifiedItem): { basePrice: number, tier: string, surcharges: { description: string, price: number }[], total: number } | null => {
    // If a manual price is set, it overrides everything
    if (item.manualPrice !== undefined) {
        return {
            basePrice: item.manualPrice,
            tier: 'Manual Price',
            surcharges: [],
            total: item.manualPrice
        };
    }

    if (!isChargeable(item.classification.condition_hint)) {
        return null;
    }

    const { tier, price } = getItemPriceTier(item);
    let itemTotal = price;
    const surcharges: { description: string, price: number }[] = [];

    if (item.classification.handling_flag.includes('disassembly')) {
        const surcharge = { description: `Disassembly`, price: 40.00 };
        surcharges.push(surcharge);
        itemTotal += surcharge.price;
    }
    
    const hasStairs = item.classification.handling_flag.includes('stairs likely');
    if (hasStairs && (tier === 'Large Item' || tier === 'Extra-Large Item')) {
        const surcharge = { description: `Stairs Fee`, price: 30.00 };
        surcharges.push(surcharge);
        itemTotal += surcharge.price;
    }

    return {
        basePrice: price,
        tier,
        surcharges,
        total: itemTotal
    };
};


export const calculatePickupPrice = (submission: Submission): PriceBreakdown | null => {
    const breakdown: PriceBreakdown = {
        itemFees: [],
        surcharges: [],
        total: 0
    };
    
    let hasChargeableItems = false;

    submission.items.forEach(item => {
        const priceDetails = calculateItemPrice(item);
        if (priceDetails) {
            hasChargeableItems = true;
            breakdown.itemFees.push({ description: `${priceDetails.tier}: ${item.classification.subtype}`, price: priceDetails.basePrice });
            // Add subtype to surcharge description for clarity in the main tooltip
            priceDetails.surcharges.forEach(s => {
                breakdown.surcharges.push({ description: `${s.description} (${item.classification.subtype})`, price: s.price });
            });
            breakdown.total += priceDetails.total;
        }
    });

    if (!hasChargeableItems) {
        return null; // No charge for this pickup
    }

    return breakdown;
};