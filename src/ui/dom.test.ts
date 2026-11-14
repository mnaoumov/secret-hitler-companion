import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  clear,
  element,
  formatPercentage,
  select,
  textInput
} from './dom.ts';

describe('clear', () => {
  it('removes every child', () => {
    const node = element('div', {}, [element('span'), element('span')]);

    clear(node);

    expect(node.childNodes).toHaveLength(0);
  });
});

describe('element', () => {
  it('builds a bare element when given no options', () => {
    const node = element('p');

    expect(node.tagName).toBe('P');
    expect(node.className).toBe('');
    expect(node.hasAttribute('aria-pressed')).toBe(false);
  });

  it('applies every option and appends the children', () => {
    const onClick = vi.fn();
    const child = element('span', { text: ' and child' });
    const node = element('button', {
      className: 'button',
      disabled: true,
      onClick,
      pressed: false,
      text: 'label',
      title: 'tooltip'
    }, [child]);

    node.dispatchEvent(new Event('click'));

    expect(node.className).toBe('button');
    expect(node.disabled).toBe(true);
    expect(node.title).toBe('tooltip');
    expect(node.getAttribute('aria-pressed')).toBe('false');
    expect(node.textContent).toBe('label and child');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('ignores `disabled` on an element that cannot be disabled', () => {
    const node = element('div', { disabled: true });

    expect(node.hasAttribute('disabled')).toBe(false);
  });

  it('leaves a button enabled unless told otherwise', () => {
    expect(element('button', { disabled: false }).disabled).toBe(false);
  });
});

describe('formatPercentage', () => {
  it('renders one decimal', () => {
    expect(formatPercentage(0.375)).toBe('37.5%');
  });

  it('renders an impossible outcome as a dash', () => {
    expect(formatPercentage(0)).toBe('—');
  });
});

describe('select', () => {
  it('builds the options, selects the value and reports a change', () => {
    const onChange = vi.fn();
    const node = select({
      className: 'picker',
      label: 'Seat',
      onChange,
      options: [
        { label: 'One', value: '1' },
        { isDisabled: true, label: 'Two', value: '2' },
        { label: 'Three', value: '3' }
      ],
      value: '3'
    });

    expect(node.className).toBe('picker');
    expect(node.getAttribute('aria-label')).toBe('Seat');
    expect(node.value).toBe('3');
    expect(node.options[1]?.disabled).toBe(true);

    node.value = '1';
    node.dispatchEvent(new Event('change'));

    expect(onChange).toHaveBeenCalledWith('1');
  });

  it('defaults to no class', () => {
    const node = select({ label: 'Seat', onChange: vi.fn(), options: [], value: '' });

    expect(node.className).toBe('');
  });
});

describe('textInput', () => {
  it('builds the field and reports what is typed', () => {
    const onInput = vi.fn();
    const node = textInput({ className: 'name', label: 'Name', maxLength: 16, onInput, value: 'Ann' });

    expect(node.type).toBe('text');
    expect(node.className).toBe('name');
    expect(node.value).toBe('Ann');
    expect(node.maxLength).toBe(16);
    expect(node.getAttribute('aria-label')).toBe('Name');

    node.value = 'Anna';
    node.dispatchEvent(new Event('input'));

    expect(onInput).toHaveBeenCalledWith('Anna');
  });

  it('defaults to no class', () => {
    const node = textInput({ label: 'Name', maxLength: 16, onInput: vi.fn(), value: '' });

    expect(node.className).toBe('');
  });
});
