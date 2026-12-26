/**
 * 第四天灾骰子脚本 v2.4
 *
 * 功能：
 * 1. 用户正常发送消息时生成新骰池
 * 2. 点击“重新生成”时生成新骰池
 * 3. Swipe 和 Continue 不刷新骰池
 * 4. 将骰池注入聊天上下文 depth 0
 * 5. 保留 /dice 手动刷新命令
 * 6. 自动刷新时不显示 toastr 提示
 */

function generateRealRandomDice(sides, count) {
    const array = new Uint32Array(count);
    crypto.getRandomValues(array);

    const result = [];

    for (let i = 0; i < count; i++) {
        result.push((array[i] % sides) + 1);
    }

    return result;
}

function buildSystemDicePoolString() {
    const d20 = generateRealRandomDice(20, 80);
    const d12 = generateRealRandomDice(12, 45);
    const d10 = generateRealRandomDice(10, 100);
    const d8 = generateRealRandomDice(8, 120);
    const d6 = generateRealRandomDice(6, 75);
    const d4 = generateRealRandomDice(4, 50);
    const d100 = generateRealRandomDice(100, 10);

    return `
<SystemDicePool>
【系统本回合真实骰池供给 — 约1480 token】
D20 均为原骰。仅单体攻防对抗在判定时将各自原骰点数乘2，每方仍取一枚（优劣势按规则择骰）。按骰型从首枚顺序取，用过不重复。耗尽时只暂停缺骰的裁定，不循环、不补造。
D20:[${d20.join(', ')}]
D12:[${d12.join(', ')}]
D10:[${d10.join(', ')}]
D8:[${d8.join(', ')}]
D6:[${d6.join(', ')}]
D4:[${d4.join(', ')}]
D100:[${d100.join(', ')}]
</SystemDicePool>`;
}

$(() => {
    const {
        eventSource,
        event_types,
        SlashCommandParser,
        setExtensionPrompt
    } = SillyTavern;

    /**
     * 生成并注入骰池。
     *
     * @param {string} source 刷新来源，用于控制台记录
     * @returns {string|null} 生成的骰池；失败时返回 null
     */
    function refreshDicePool(source) {
        try {
            const pool = buildSystemDicePoolString();

            setExtensionPrompt(
                'script_inject_dice_pool',
                pool,
                1,      // IN_CHAT
                0,      // depth 0
                false,
                0       // SYSTEM
            );

            console.log(`[第四天灾骰子] ${source}：骰池已刷新`);


            return pool;
        } catch (error) {
            console.error(
                `[第四天灾骰子] ${source}：骰池刷新失败`,
                error
            );

            return null;
        }
    }

    // 脚本启动提示，只在脚本加载时触发一次
    if (typeof toastr !== 'undefined') {
        toastr.success(
            '骰子脚本已启动。',
            '云璃提示'
        );
    }

    if (eventSource) {
        /*
         * 正常发送消息：
         * 用户发送新消息时刷新骰池。
         */
        const messageSentEvent =
            event_types?.MESSAGE_SENT ?? 'message_sent';

        eventSource.on(messageSentEvent, () => {
            refreshDicePool('正常发送消息');
        });

        /*
         * 重新生成：
         * GENERATION_STARTED 还会被 Swipe、Continue 等操作触发，
         * 因此必须检查 generationType，只处理 regenerate。
         */
        const generationStartedEvent =
            event_types?.GENERATION_STARTED ?? 'generation_started';

        eventSource.on(generationStartedEvent, (generationType) => {
            /*
             * 不同版本可能直接传入字符串，
             * 也可能传入带 type 字段的对象。
             */
            const type =
                typeof generationType === 'string'
                    ? generationType
                    : generationType?.type;

            console.log(
                '[第四天灾骰子] 检测到生成开始，生成类型：',
                type ?? generationType
            );

            // 只处理“重新生成”
            if (type !== 'regenerate') {
                return;
            }

            refreshDicePool('重新生成');
        });
    } else {
        console.error(
            '[第四天灾骰子] SillyTavern.eventSource 不可用'
        );
    }

    // 保留 /dice 手动刷新命令
    if (SlashCommandParser) {
        SlashCommandParser.addCommand(
            'dice',
            () => {
                const pool = refreshDicePool('手动命令');

                if (pool && typeof toastr !== 'undefined') {
                    toastr.success(
                        '本轮骰池已刷新。',
                        '骰子系统'
                    );
                }

                return pool ?? '';
            },
            [],
            '🎲 生成真实随机骰池（D20/D12/D10/D8/D6/D4/D100）并注入 AI 上下文'
        );
    } else {
        console.error(
            '[第四天灾骰子] SlashCommandParser 不可用'
        );
    }
});
