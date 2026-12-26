// Misconception library. Each entry has a name, a plain-language explanation,
// a hint, a short worked correction (2-3 steps) and one practice follow-up.
export const MISCONCEPTIONS = {
  sign_error_move: {
    name: 'Sign error when moving a term across the equals sign',
    topic: 'Linear equations',
    explanation:
      'When a term moves from one side of the equals sign to the other, its sign must change. Adding a term to one side and subtracting it from the other keeps both sides equal.',
    hint: 'Look at the term that changed sides. Did you flip its sign? A term that is added on the left becomes subtracted on the right.',
    correction: [
      'Start: 2x + 3 = 11',
      'Subtract 3 from both sides: 2x = 11 - 3',
      'Simplify: 2x = 8, so x = 4',
    ],
    followUp: {
      question: 'Solve for x: 3x + 5 = 20. Type the value of x (for example: x = 4).',
      expected: 'x = 5',
      hint: 'Move +5 to the right side and change its sign: 3x = 20 - 5.',
    },
  },
  inverse_operation: {
    name: 'Used the wrong inverse operation on both sides',
    topic: 'Linear equations',
    explanation:
      'To undo an operation, use its opposite. To undo "multiplied by 2", divide by 2. To undo "divided by 2", multiply by 2. The same operation must be done to both sides.',
    hint: 'Ask what is being done to x, then do the opposite to both sides.',
    correction: [
      'Start: 2x = 8',
      'x is multiplied by 2, so divide both sides by 2',
      'x = 8 / 2 = 4',
    ],
    followUp: {
      question: 'Solve for x: x / 4 = 3. Type the value of x (for example: x = 4).',
      expected: 'x = 12',
      hint: 'x is divided by 4, so multiply both sides by 4.',
    },
  },
  divide_one_side: {
    name: 'Divided only one side of the equation',
    topic: 'Linear equations',
    explanation:
      'An equation stays balanced only when you do the same operation to both sides. If you divide the left side by 2, you must divide the right side by 2 as well.',
    hint: 'Check both sides after dividing. Did the right side change too?',
    correction: [
      'Start: 2x = 8',
      'Divide both sides by 2: 2x / 2 = 8 / 2',
      'x = 4',
    ],
    followUp: {
      question: 'Solve for x: 5x = 45. Type the value of x (for example: x = 4).',
      expected: 'x = 9',
      hint: 'Divide both sides by 5.',
    },
  },
  multiply_one_side: {
    name: 'Multiplied only one side of the equation',
    topic: 'Linear equations',
    explanation:
      'When you multiply to clear a fraction, multiply every term on both sides. Changing only one side breaks the balance.',
    hint: 'Multiply both sides by the denominator. Check that the other side changed too.',
    correction: [
      'Start: x / 3 = 4',
      'Multiply both sides by 3: 3 * (x / 3) = 3 * 4',
      'x = 12',
    ],
    followUp: {
      question: 'Solve for x: x / 5 = 6. Type the value of x (for example: x = 4).',
      expected: 'x = 30',
      hint: 'Multiply both sides by 5.',
    },
  },
  distribute_negative: {
    name: 'Distributed the negative sign wrongly',
    topic: 'Simplifying expressions',
    explanation:
      'A negative sign in front of a bracket multiplies every term inside. For example, -(x - 3) = -x + 3: both signs flip inside the bracket.',
    hint: 'Write the negative as -1 times the bracket, then multiply each term inside by -1.',
    correction: [
      'Start: 5 - 2(x + 3)',
      'Multiply inside first: 5 - 2x - 6',
      'Simplify: -2x - 1',
    ],
    followUp: {
      question: 'Simplify: -(x - 4). Type your answer (for example: -x + 4).',
      expected: '-x + 4',
      hint: 'Multiply both terms inside by -1: -x and +4.',
    },
  },
  bodmas_before_brackets: {
    name: 'BODMAS: multiplied before opening the bracket',
    topic: 'Order of operations (BODMAS)',
    explanation:
      'Brackets come first. In 2 * (3 + 4), add inside the bracket before you multiply. Multiplying only the first term inside the bracket is not allowed.',
    hint: 'Work out the value inside the bracket first. Then multiply.',
    correction: [
      'Start: 2 * (3 + 4)',
      'Brackets first: 2 * 7',
      'Multiply: 14',
    ],
    followUp: {
      question: 'Work out: 3 * (2 + 5). Type the answer.',
      expected: '21',
      hint: 'Add inside the bracket first: 2 + 5 = 7. Then 3 * 7.',
    },
  },
  bodmas_left_to_right: {
    name: 'BODMAS: worked left to right and ignored order',
    topic: 'Order of operations (BODMAS)',
    explanation:
      'Multiplication and division come before addition and subtraction. Work left to right only when the operators have the same priority.',
    hint: 'Underline the multiplication or division parts first. Do them before adding or subtracting.',
    correction: [
      'Start: 2 + 3 * 4',
      'Multiply first: 2 + 12',
      'Add: 14',
    ],
    followUp: {
      question: 'Work out: 5 + 2 * 6. Type the answer.',
      expected: '17',
      hint: 'Do 2 * 6 first, then add 5.',
    },
  },
  fraction_add_denominators: {
    name: 'Added fractions without a common denominator',
    topic: 'Fractions',
    explanation:
      'You can add only parts of the same size. Rewrite the fractions with a common denominator before you add. Adding the top numbers and the bottom numbers gives a wrong answer.',
    hint: 'Find the lowest common multiple of the denominators first. Then change both fractions to that denominator.',
    correction: [
      'Start: 1/2 + 1/3',
      'Common denominator 6: 3/6 + 2/6',
      'Add the numerators: 5/6',
    ],
    followUp: {
      question: 'Work out: 1/4 + 1/2. Type your answer as a fraction (for example: 3/4).',
      expected: '3/4',
      hint: 'Rewrite 1/2 as 2/4. Then add 1/4 + 2/4.',
    },
  },
  fraction_forgot_scale: {
    name: 'Changed the denominator but not the numerator',
    topic: 'Fractions',
    explanation:
      'When you make the denominators the same, each numerator must change with its fraction. Multiply the numerator by the same number that you multiplied the denominator by.',
    hint: 'For each fraction, ask: what did I multiply the denominator by? Multiply the numerator by the same number.',
    correction: [
      'Start: 1/2 + 1/3',
      'Common denominator 6: (1*3)/(2*3) + (1*2)/(3*2)',
      'Add: 3/6 + 2/6 = 5/6',
    ],
    followUp: {
      question: 'Work out: 1/2 + 1/4. Type your answer as a fraction (for example: 3/4).',
      expected: '3/4',
      hint: 'Rewrite 1/2 as 2/4. Then add 2/4 + 1/4.',
    },
  },
  percent_wrong_base: {
    name: 'Percentage of the wrong base',
    topic: 'Percentages',
    explanation:
      'For percentage change, divide the change by the ORIGINAL amount. For an increase from 50 to 60, the change 10 is compared with the old value 50, not the new value 60.',
    hint: 'Ask: what was the starting amount? That amount goes in the denominator.',
    correction: [
      'Start: change = 60 - 50 = 10',
      'Divide by the original amount: 10/50 * 100',
      'Answer: 20%',
    ],
    followUp: {
      question: 'A price rises from 40 to 50. Find the percentage increase. Type the number of percent (for example: 25).',
      expected: '25',
      hint: 'Change is 10. Divide by the original amount 40, then multiply by 100.',
    },
  },
  percent_as_amount: {
    name: 'Treated a percentage as a plain amount',
    topic: 'Percentages',
    explanation:
      'A percentage is a fraction of 100. "20% of 800" means (20/100) * 800 = 160, not 20 and not 20 * 800.',
    hint: 'Write the percent as a fraction over 100, then multiply by the whole amount.',
    correction: [
      'Start: 20% of 800',
      'Write as a fraction: 20/100 * 800',
      'Multiply: 160',
    ],
    followUp: {
      question: 'Find 25% of 200. Type the answer.',
      expected: '50',
      hint: '25% is 25/100. Multiply 25/100 by 200.',
    },
  },
  ratio_added_parts: {
    name: 'Added or subtracted the same number from both ratio parts',
    topic: 'Ratio and proportion',
    explanation:
      'Equivalent ratios are made by multiplying or dividing both parts by the same number. Adding or subtracting the same number changes the ratio.',
    hint: 'Divide both numbers by their highest common factor. Do not add or subtract.',
    correction: [
      'Start: 4 : 6',
      'Both numbers can be divided by 2',
      'Answer: 2 : 3',
    ],
    followUp: {
      question: 'Simplify the ratio 6 : 9. Type your answer with a colon (for example: 2 : 3).',
      expected: '2/3',
      hint: 'Divide both numbers by 3.',
    },
  },
  combine_unlike_terms: {
    name: 'Combined unlike terms',
    topic: 'Simplifying expressions',
    explanation:
      'You can add or subtract only like terms: terms with the same letter part. 2x + 3 stays 2x + 3. The 3 has no x, so it cannot join the 2x.',
    hint: 'Circle the x-terms and the plain numbers. Collect each group separately.',
    correction: [
      'Start: 2x + 3',
      '2x and 3 are unlike terms, so nothing can be combined',
      'Answer: 2x + 3',
    ],
    followUp: {
      question: 'Simplify: 5x + 4. Type your answer (for example: 2x + 3).',
      expected: '5x + 4',
      hint: 'The 4 has no x, so it stays separate.',
    },
  },
  cancel_added_terms: {
    name: 'Cancelled terms that are added, not multiplied',
    topic: 'Simplifying expressions',
    explanation:
      'You may cancel a factor only when it multiplies the whole top and the whole bottom. In (2x + 3)/3, the 3 on top is added, so it cannot be cancelled with the 3 on the bottom.',
    hint: 'Check the sign in front of the term you want to cancel. Addition and subtraction block cancellation.',
    correction: [
      'Start: (2x + 3)/3',
      'The numerator is a sum, so split it: 2x/3 + 3/3',
      'Answer: 2x/3 + 1',
    ],
    followUp: {
      question: 'Simplify: (4x + 6)/2. Type your answer (for example: 2x + 3).',
      expected: '2x + 3',
      hint: 'Split the fraction: 4x/2 + 6/2.',
    },
  },
  area_forgot_half: {
    name: 'Forgot the 1/2 in the triangle area formula',
    topic: 'Area and perimeter',
    explanation:
      'The area of a triangle is (1/2) * base * height. A triangle is half of a rectangle with the same base and height.',
    hint: 'Multiply base by height, then divide by 2.',
    correction: [
      'Start: (1/2) * 8 * 5',
      'Multiply: 40',
      'Divide by 2: 20',
    ],
    followUp: {
      question: 'Find the area of a triangle with base 10 cm and height 6 cm. Type the number only.',
      expected: '30',
      hint: 'Area = (1/2) * 10 * 6.',
    },
  },
  square_as_double: {
    name: 'Treated a square as multiplying by 2',
    topic: 'Area and perimeter',
    explanation:
      'x squared means x * x, not 2 * x. For example, 5 squared is 5 * 5 = 25, not 10.',
    hint: 'Write the power as repeated multiplication: 5^2 = 5 * 5.',
    correction: [
      'Start: 3.14 * 5^2',
      'Square first: 5^2 = 25',
      'Multiply: 3.14 * 25 = 78.5',
    ],
    followUp: {
      question: 'Work out: 4^2 + 1. Type the answer.',
      expected: '17',
      hint: '4^2 means 4 * 4 = 16. Then add 1.',
    },
  },
  arithmetic_slip: {
    name: 'Arithmetic slip',
    topic: 'Number work',
    explanation:
      'The method is right, but one calculation is wrong. Check each small sum, difference, product or quotient again.',
    hint: 'Redo the calculation slowly, or use a different order to check it.',
    correction: [
      'The method in the line before was correct',
      'Recalculate the number carefully',
      'Then continue with the same method',
    ],
    followUp: {
      question: 'Work out: 17 + 25. Type the answer.',
      expected: '42',
      hint: '17 + 20 = 37, then add 5.',
    },
  },
  other_error: {
    name: 'Incorrect step that does not follow from the line before',
    topic: 'General',
    explanation:
      'This line is not equal to the line before it. Recheck the operation you used and apply it to the whole expression or to both sides.',
    hint: 'Compare the two lines term by term. Find the first part that changed.',
    correction: [
      'The line before this one was correct',
      'Apply one valid operation to the whole line',
      'Check that both sides still balance',
    ],
    followUp: {
      question: 'Work out: 6 * (2 + 3). Type the answer.',
      expected: '30',
      hint: 'Brackets first: 2 + 3 = 5. Then 6 * 5.',
    },
  },
};

export const MISCONCEPTION_IDS = Object.keys(MISCONCEPTIONS);
