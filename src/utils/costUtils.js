/**
 * Cost Calculation Utilities
 * 
 * Tính toán chi phí vận hành dựa trên số lượng câu hỏi
 * Operational cost = number_of_questions × cost_per_question
 * 
 * Note: Cost per question is an assumption representing infrastructure,
 * compute, database, and logging costs. This is used for relative
 * comparison between algorithms, not actual financial modeling.
 */

/**
 * Calculate total operational cost
 * @param {number} numberOfQuestions - Number of questions
 * @param {number} costPerQuestion - Cost per question (default: 0.03 USD)
 * @returns {number} Total operational cost
 */
function calculateTotalCost(numberOfQuestions, costPerQuestion = 0.03) {
    return numberOfQuestions * costPerQuestion;
}

/**
 * Calculate cost reduction percentage compared to baseline
 * @param {number} baselineCost - Cost of baseline algorithm (e.g., Random)
 * @param {number} currentCost - Cost of current algorithm
 * @returns {number} Cost reduction percentage (0-100)
 */
function calculateCostReduction(baselineCost, currentCost) {
    if (baselineCost === 0) return 0;
    return ((baselineCost - currentCost) / baselineCost) * 100;
}

/**
 * Calculate cost for multiple algorithms
 * @param {Object} algorithmStats - Object with algorithm names and question counts
 * @param {number} costPerQuestion - Cost per question
 * @returns {Object} Cost analysis for each algorithm
 * 
 * @example
 * const stats = {
 *   random: { questionCount: 40 },
 *   thompson: { questionCount: 25 },
 *   hdoc: { questionCount: 15 }
 * };
 * const result = calculateAlgorithmCosts(stats, 0.03);
 */
function calculateAlgorithmCosts(algorithmStats, costPerQuestion = 0.03) {
    const results = {};
    let baselineCost = null;
    let baselineName = null;

    // Calculate costs
    for (const [algorithmName, stats] of Object.entries(algorithmStats)) {
        const questionCount = stats.questionCount || 0;
        const cost = calculateTotalCost(questionCount, costPerQuestion);
        
        results[algorithmName] = {
            algorithm: algorithmName,
            questionCount,
            cost: parseFloat(cost.toFixed(2)),
            costReduction: null // Will be calculated after baseline is set
        };

        // Set first algorithm as baseline (usually Random)
        if (baselineCost === null) {
            baselineCost = cost;
            baselineName = algorithmName;
        }
    }

    // Calculate cost reduction relative to baseline
    for (const [algorithmName, result] of Object.entries(results)) {
        if (algorithmName !== baselineName) {
            result.costReduction = parseFloat(
                calculateCostReduction(baselineCost, result.cost).toFixed(2)
            );
        } else {
            // Baseline algorithm has 0% cost reduction (it's the baseline)
            result.costReduction = 0;
        }
    }

    return {
        baseline: baselineName,
        costPerQuestion,
        algorithms: results
    };
}

/**
 * Run sensitivity analysis with multiple cost scenarios
 * @param {Object} algorithmStats - Object with algorithm names and question counts
 * @param {Array<number>} costScenarios - Array of cost_per_question values
 * @returns {Object} Cost analysis for each scenario
 */
function sensitivityAnalysis(algorithmStats, costScenarios = [0.01, 0.03, 0.05]) {
    const results = {};

    for (const costPerQuestion of costScenarios) {
        results[costPerQuestion] = calculateAlgorithmCosts(algorithmStats, costPerQuestion);
    }

    return {
        scenarios: costScenarios,
        results
    };
}

module.exports = {
    calculateTotalCost,
    calculateCostReduction,
    calculateAlgorithmCosts,
    sensitivityAnalysis
};

