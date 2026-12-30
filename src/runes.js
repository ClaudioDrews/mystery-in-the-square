/* The writing of whoever came in the saucer. The guide was put into Chinese and each character cut down to a few
 * straight strokes, so that it has the rhythm of a real text and nobody reads it, whatever language they speak.
 * The table of signs is made by scripts/runes.py: run it again after changing the text. */
(function(root) {
    'use strict';
    const TEXT = `如何冒充本地居民

甲、居民从植物里吸热水。用吸管好好搅一搅。

乙、他们崇拜一只狼和一名战士，日子不同。就说两个都支持。

丙、若有人道谢，你会听到值得一词。含义不明。随机应变。

丁、他们以糖和蛋黄为食。请问咸馅是什么。

如有疑问，就谈潮湿。总是有效。

若有人问你是哪家的，请离开。没有简短的回答。

背面手写：他们坐在一起不说话。查明有何用处。`;
    // The service order of the last night, torn between one sign and the next.
    const ORDER = `把黑猫带回家`;
    const SIGNS = {
        如: 'M1 4L9 7M1 13L5 7M5 4L9 1', 何: 'M1 4L5 10M1 4L9 7M5 7L9 10', 冒: 'M1 1L9 4M1 4L9 13M1 13L9 1', 充: 'M1 4L9 7M1 13L5 7M5 1L5 7',
        本: 'M1 10L5 4M5 1L5 13M5 4L9 10', 地: 'M1 4L9 7M1 10L5 7M5 7L5 13', 居: 'M1 4L9 10M1 10L9 13M1 13L9 1', 民: 'M1 4L9 13M1 13L5 10M5 1L5 7',
        甲: 'M1 1L1 7M1 4L9 7M5 1L5 13', 从: 'M1 4L9 13M5 7L5 13M5 7L9 10', 植: 'M1 4L9 13M1 10L9 1M5 10L9 4', 物: 'M1 1L9 4M1 4L9 7M1 10L5 4',
        里: 'M1 4L9 13M1 13L9 4M5 1L5 13', 吸: 'M1 1L9 13M1 4L5 1M1 10L5 4', 热: 'M1 1L9 10M1 7L5 4M1 13L5 7', 水: 'M1 4L9 10M5 1L5 13M5 7L9 4',
        用: 'M1 7L9 4M1 10L9 7M5 1L5 13', 管: 'M1 1L9 7M1 4L9 13M5 7L9 1', 好: 'M1 4L9 7M1 7L5 13M1 13L9 1', 搅: 'M1 4L9 7M5 4L9 1M5 10L9 7',
        一: 'M1 4L5 7', 乙: 'M1 1L9 4M1 10L5 4M1 10L5 13', 他: 'M1 7L9 4M5 7L5 13M5 10L9 7', 们: 'M1 4L9 1M1 7L5 4M9 1L9 10',
        崇: 'M1 1L9 13M1 13L9 1M5 1L5 13', 拜: 'M1 7L9 1M1 7L9 10M5 7L9 4', 只: 'M1 13L5 7M5 7L9 4M5 7L9 13', 狼: 'M1 1L9 13M1 10L5 4M1 13L9 4',
        和: 'M1 4L5 1M1 4L9 13M1 10L9 1', 名: 'M1 10L9 4M1 10L9 13M5 1L9 4', 战: 'M1 7L9 4M1 10L9 13M5 7L9 13', 士: 'M1 7L5 4M5 1L5 13M5 4L9 7',
        日: 'M1 1L1 13M1 7L9 4M1 13L9 10', 子: 'M1 7L5 4M5 1L5 13M5 4L9 1', 不: 'M1 1L5 4M1 10L5 4M5 1L5 13M5 4L9 10', 同: 'M1 1L1 13M1 1L9 10M5 10L9 7',
        就: 'M1 7L9 13M1 10L9 1M5 10L9 4', 说: 'M1 10L9 13M5 1L5 10M5 10L9 4', 两: 'M1 1L9 10M1 10L9 1M5 1L9 7', 个: 'M1 1L5 4M1 7L5 4M5 1L5 13M5 4L9 7',
        都: 'M1 4L9 1M1 10L5 4M1 10L9 7', 支: 'M1 13L5 10M5 1L5 10M5 10L9 13', 持: 'M1 4L9 7M1 7L9 10M5 4L9 1M5 10L9 7', 丙: 'M1 7L5 1M1 10L9 7M5 1L5 7',
        若: 'M1 1L5 4M1 10L9 1M1 10L9 13', 有: 'M1 7L5 10M1 7L9 4M5 7L9 10', 人: 'M1 13L5 7M5 1L5 7M5 7L9 13', 道: 'M1 13L9 4M5 1L5 13M5 4L9 1',
        谢: 'M1 1L9 10M1 7L9 4M5 1L5 13', 你: 'M1 7L5 4M1 13L9 4M5 4L9 10', 会: 'M1 7L5 1M1 7L9 13M1 13L9 4', 听: 'M1 4L1 10M1 10L9 4M5 1L5 10',
        到: 'M1 1L9 10M1 7L5 1M1 13L5 7', 值: 'M1 4L9 13M1 13L5 10M5 7L9 4', 得: 'M1 7L9 10M5 1L5 10M5 7L9 4', 词: 'M5 1L5 10M5 4L9 10M5 10L9 7',
        含: 'M1 7L5 1M1 13L9 4M5 1L5 7', 义: 'M1 13L9 4M5 1L5 7M5 10L9 13', 明: 'M1 4L9 10M1 10L9 4M5 1L5 10', 随: 'M1 1L9 10M1 4L9 13M1 10L9 1',
        机: 'M1 4L9 13M1 7L5 10M5 1L5 7', 应: 'M1 4L9 13M1 10L9 13M5 1L5 7', 变: 'M1 7L5 1M1 7L9 13M1 13L5 10', 丁: 'M1 1L5 4M5 1L5 13M5 4L9 1',
        以: 'M1 10L9 7M5 4L9 7M5 7L9 13', 糖: 'M1 1L9 7M1 4L9 10M1 10L9 4', 蛋: 'M1 1L9 13M5 1L5 13M5 4L9 1', 黄: 'M1 4L9 1M1 13L9 4M5 4L5 10',
        为: 'M1 1L5 4M1 4L9 7M1 13L5 7', 食: 'M1 4L9 13M5 1L5 10M5 7L9 4', 请: 'M1 1L9 4M5 4L5 10M5 4L9 10', 问: 'M1 4L1 13M1 10L9 7M5 4L9 10',
        咸: 'M1 4L9 1M1 4L9 13M1 10L9 1M5 10L9 4', 馅: 'M1 1L9 10M1 10L9 13M5 4L5 13', 是: 'M1 4L9 7M1 10L9 13M5 1L5 13', 什: 'M1 4L9 7M1 7L5 4M5 1L9 7',
        么: 'M1 7L5 1M1 13L5 7M1 13L9 10', 疑: 'M1 4L9 7M1 7L9 13M1 13L9 1', 谈: 'M1 4L9 13M1 10L5 13M1 10L9 1', 潮: 'M1 10L9 4M5 1L5 13M5 10L9 7',
        湿: 'M1 1L9 4M5 4L5 13M5 10L9 13', 总: 'M1 10L5 7M1 10L5 13M5 13L9 10', 效: 'M1 1L9 13M1 7L5 1M1 13L9 1', 哪: 'M1 1L9 10M1 7L5 1M1 10L9 1',
        家: 'M1 1L9 13M5 1L5 13M5 1L9 4', 的: 'M1 1L9 10M1 4L1 13M1 10L5 4', 离: 'M1 1L9 10M1 4L9 13M1 10L9 4', 开: 'M1 7L5 1M1 13L9 1M5 1L9 4',
        没: 'M1 4L9 13M5 1L5 7M5 1L9 7', 简: 'M1 1L9 7M1 4L5 7M1 10L9 7', 短: 'M1 4L9 1M1 7L9 4M5 4L5 13', 回: 'M1 1L1 13M1 13L9 10M5 10L9 4',
        答: 'M1 1L9 10M1 7L9 10M5 4L9 1', 背: 'M1 1L9 13M1 4L5 10M1 10L9 4', 面: 'M1 4L9 13M1 7L5 4M1 13L9 1', 手: 'M1 7L5 10M5 1L5 13M5 10L9 7',
        写: 'M1 1L9 10M1 10L9 1M5 13L9 10', 坐: 'M1 7L5 1M5 1L5 13M5 4L9 7', 在: 'M1 1L9 4M1 7L5 4M1 7L5 13', 起: 'M1 1L5 7M1 10L9 4M1 10L9 13',
        话: 'M1 1L9 10M1 13L9 4M5 13L9 10', 查: 'M1 7L5 4M1 13L5 10M5 1L5 13M5 4L9 7', 处: 'M1 1L5 4M1 7L9 4M1 13L5 7', 把: 'M1 4L9 1M1 10L5 4M1 13L9 1',
        黑: 'M1 1L9 13M1 13L9 1M5 1L5 10', 猫: 'M1 4L9 7M1 7L9 10M5 1L5 7', 带: 'M1 7L5 1M5 1L5 13M5 1L9 7'
    };
    const DOT = 'M3 12L5 14M5 12L3 14';
    const draw = d => `<svg class="rune" viewBox="0 0 10 15"><path d="${d}"/></svg>`;
    /** The whole page, one paragraph for each of the guide. */
    const html = () => TEXT.split('\n\n').map(p => `<p>${p.match(/[\u4e00-\u9fff][^\u4e00-\u9fff]?/g).map(([c, end]) => `<span>${draw(SIGNS[c])}${end ? draw(DOT) : ''}</span>`).join('<wbr>')}</p>`).join('');
    /** The service order, with a gap for each sign still missing. */
    const order = found => '<p class="order">' + [...ORDER].map((c, i) => `<span${found.includes(i) ? '>' + draw(SIGNS[c]) : ' class="gap">'}</span>`).join('') + '</p>';
    const api = { html, order, TEXT, ORDER, SIGNS };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Runes = api;
})(typeof window !== 'undefined' ? window : globalThis);
