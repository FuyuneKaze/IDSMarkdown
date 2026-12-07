// SPDX-License-Identifier: GPL-3.0-only
// Copyright 2020, 2025  kurgm

import clsx from 'clsx/lite';
import React, { useRef, useCallback, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch } from '../hooks';
import { editorActions } from '../actions/editor';
import { search } from '../callapi';
import args from '../args';

import PartsList from './PartsList';

import styles from './PartsSearch.module.css';

const searchSuggestions = ['一', '丨', '丿', '丶', '乀', '乛', '𠃍', '𠃌', '㇇', '乙',
    '㇈', '𠄎', '亅', '㇁', '乚', '𠃊', '㇄', '𠄌', '𠃑', '㇉', '𠃋', '𡿨', '㇂', '匚',
    '丅', '丆', '丂', '𠂇', '匸', '𬺰', '𠀁', '𫠠', '刂', '冂', '⺊', '〢', '丄', '𠃎',
    '亻', '𠂉', '勹', '⺈', '乂', '㐅', '𠂊', '𰀪', '𠂆', '𠤎', '⺆', '冖', '亠', '冫',
    '讠', '丷', '⺀', '𬼀', 'コ', '卩', '㔾', '龴', 'ユ', '𰆊', '阝', '廴', '凵', '丩', 
    '𠂈', '厶', '巜', '𢎘', '艹', '扌', '廾', '亍', '𰀁', '尢', '卄', '𰀄', '亐', '㐄', 
    '𠫓', '𠫔', '𠆣', '𰀃', '𡕒', '夨', '囗', '𡭔', '⺌', '𰀠', '𠔼', '〣', '𣥂', '𠀃', '犭', 
    '彳', '夂', '彡', '饣', '夊', '亼', '亇', '乇', '𫶧', '𰃦', '𠂋', '𠂎', '亽', '𠓛', '𠚤', 
    '𱍸', '氵', '忄', '辶', '宀', '䒑', '丬', '𭕄', '𫜹', '⺕', '彐', '卪', '卂', '𠃓', '屮', 
    '彑', '𫝀', '亾', '乆', '纟', '巛', '龷', '卝', '廿', '𠮛', '帀', '旡', '厷', '龶', '𢆰', 
    '耂', '朩', '丏', '攴', '𠔿', '龰', '⺝', '冄', '冃', '𫩏', '𦉪', '禸', '𰀡', '𦉫', '𠁣', 
    '⺼', '攵', '殳', '爫', '𧘇', '爻', '仌', '壬', '𡈼', '𠂔', '龵', '厃', '尣', '卬', '卆', 
    '仒', '𠂒', '丯', '𱼀', '灬', '冘', '㓁', '𠫓', '折', '夬', '肀', '弔', '𠬝', '刅', '𢀳', 
    '𠃜', '丮', '㣺', '爿', '𠬞', '㞢', '毋', '丱', '厸', '犮', '戊', '𰀉', '𡗜', '𠀎', '𡗗', 
    '𫇦', '戉', '𣄼', '圥', '戋', '朮', '𤴓', '卌', '𬺻', '𪩲', '罒', '冋', '曳', '𠕁', '歺', 
    '龱', '𪠲', '龸', '𠀐', '𦉰', '囙', '丗', '𮍌', '钅', '氐', '卯', '㐱', '㐌', '尒', '夗', 
    '刍', '㕣', '𠂡', '夘', '𬼉', '疒', '衤', '𢆉', '宂', '𰃮', '折', '癶', '㠯', '疋', '𢀖', 
    '𠬤', '氶', '㞋', '𡰪', '𤴔', '氺', '弁', '耒', '覀', '𢦏', '朿', '幵', '㓞', '襾', '巩', 
    '𤰔', '㐁', '𠀠', '吅', '虍', '尗', '𠕋', '𥫗', '𦥑', '𠂤', '囟', '舛', '夅', '𠂢', '甶', 
    '𠇍', '𠂭', '𧰨', '𠫤', '𫥞', '乑', '𭤨', '龹', '𦍌', '㐫', '屰', '𣅀', '𰁜', '折', '艮', 
    '聿', '𢑑', '劦', '叒', '艸', '糸', '䏍', '厽', '酉', '豕', '巠', '孛', '𦣞', '尨', '𦣻', 
    '𦔮', '耴', '𡉵', '丣', '𫠩', '𢦒', '𧾷', '镸', '邑', '肙', '圼', '冏', '囧', '甹', '𣦼', 
    '豸', '釆', '夆', '攸', '寽', '䖝', '𦥔', '佥', '皃', '𦈢', '𭻾', '㐬', '𠬶', '𠃬', '夋', 
    '矣', '𣧄', '戼', '枼', '夌', '戔', '𦭝', '疌', '𠦝', '臤', '坴', '豖', '亟', '㚔', '叀', 
    '𡘆', '忝', '𣏟', '咼', '㝵', '畀', '冐', '㡀', '𫩠', '𦙃', '卥', '飠', '隹', '臾', '𠈌', 
    '臽', '匊', '𨸏', '匋', '阜', '𥝢', '忩', '㸚', '㸒', '㑒', '咅', '𣏋', '㐭', '罙', '𢼄', 
    '斉', '㫄', '叕', '𡬠', '沓', '㣇', '甾', '畐', '壴', '垔', '耎', '荅', '㪅', '𠀷', '曷', 
    '昜', '禺', '昷', '耑', '咢', '咠', '𬙙', '𠧪', '臿', '叟', '爰', '禹', '𣬉', '矦', '弇', 
    '㲋', '爯', '叜', '㒸', '叚', '癸', '凾', '𢏚', '彖', '㚇', '芔', '𡿺', '𩠐', '尃', '㱿', 
    '冓', '𤰇', '𡘤', '髟', '𦐇', '眔', '𧴪', '畟', '丵', '䍃', '奚', '芻', '虒', '𠂹', '皋', 
    '𰮤', '竜', '𤇾', '𡨄', '隺', '冡', '圅', '鬯', '𣁋', '殸', '堇', '㒼', '埶', '𦰩', '殹', 
    '𠩺', '桼', '䙴', '𢛳', '𮍏', '虘', '虖', '啚', '𠁁', '皐', '悤', '𬀷', '𣶒', '𡕩', '啇', 
    '羕', '翏', '尞', '賁', '𦓔', '朁', '厤', '棥', '畱', '菐', '戢', '黹', '敫', '翕', '雋', 
    '㫺', '衆', '𡍮', '𤔔', '舄', '戠', '𰕎', '叅', '畺', '𣪠', '皷', '𰯲', '臧', '𡏳', '賛', 
    '𧶠', '韯', '奭', '𤴡', '雚', '霝', '夒', '喿', '睘', '睪', '豊', '豦', '㬎', '畾', '嶲', 
    '瞏', '瞿', '𪉷', '僉', '𦥯', '㥯', '夐', '臱', '䝿', '𢀩', '龠', '毚', '韱', '𤐫', '亶', 
    '𣎆', '稟', '廌', '賔', '廛', '褱', '襄', '𦎫', '𦎧', '𬴘', '𩫏', '𡕰', '㡭', '巤', '䜌'];

const initialQuery = args.name || '';

class QueryTooShortError extends Error { }

interface SearchState {
  query: string;
  result: string[] | null;
  err: unknown;
}

const initialSearchState: SearchState = {
  query: '',
  result: [],
  err: null,
};

interface PartsSearchProps {
  className?: string;
}

const PartsSearch = (props: PartsSearchProps) => {
  const queryInputRef = useRef<HTMLInputElement>(null);
  const [searchState, setSearchState] = useState<SearchState>(initialSearchState);

  const startSearch = (query: string) => {
    setSearchState({
      query,
      result: null,
      err: null,
    });
    search(query)
      .then((result) => {
        if (result === 'tooshort') {
          throw new QueryTooShortError('query too short');
        }
        if (result === 'nodata') {
          return [];
        }
        return result.split('\t');
      })
      .then((names): SearchState => ({
        query,
        result: names,
        err: null,
      }))
      .catch((reason): SearchState => ({
        query,
        result: null,
        err: reason,
      }))
      .then((newSearchState) => {
        setSearchState((currentSearchState) => (
          (currentSearchState.query === query)
            ? newSearchState
            : currentSearchState // query has changed, discard result
        ));
      });
  };

  useEffect(() => {
    if (initialQuery) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      startSearch(initialQuery);
    }
  }, []);
  const handleSearch = useCallback(() => {
    if (!queryInputRef.current) {
      return;
    }
    const query = queryInputRef.current.value;
    if (!query) {
      setSearchState({
        query,
        result: [],
        err: null,
      });
      return;
    }
    startSearch(query);
  }, []);
  const handleFormSubmit = useCallback((evt: React.FormEvent) => {
    evt.preventDefault();
    handleSearch();
  }, [handleSearch]);

  const hoverNameRef = useRef<HTMLDivElement>(null);
  const handleItemMouseEnter = useCallback((partName: string) => {
    if (!hoverNameRef.current) {
      return;
    }
    hoverNameRef.current.textContent = partName;
  }, []);
  const dispatch = useAppDispatch();
  const handleItemClick = useCallback((partName: string, evt: React.PointerEvent) => {
    if (evt.shiftKey) {
      if (!queryInputRef.current) {
        return;
      }
      queryInputRef.current.value = partName;
      startSearch(partName);
    } else {
      dispatch(editorActions.insertPart(partName));
    }
  }, [dispatch]);

  const { t } = useTranslation();
  return (
    <div className={clsx(styles.partsSearchArea, props.className)}>
      <form className={styles.partsSearchBox} onSubmit={handleFormSubmit}>
        <input defaultValue={initialQuery} list="searchList" ref={queryInputRef} />
        <button>
          {t('search')}
        </button>
        <datalist id="searchList">
          {searchSuggestions.map((suggestion, index) => (
            <option key={index} value={suggestion} />
          ))}
        </datalist>
      </form>
      <div className={styles.partsListArea}>
        {searchState.err
          ? searchState.err instanceof QueryTooShortError
            ? <div className={styles.message}>{t('search query too short')}</div>
            : <div className={styles.message}>{t('search error', { message: searchState.err })}</div>
          : !searchState.result
            ? <div className={styles.message}>{t('searching')}</div>
            : searchState.result.length === 0
              ? <div className={styles.message}>{t('no search result')}</div>
              : <PartsList
                names={searchState.result}
                handleItemClick={handleItemClick}
                handleItemMouseEnter={handleItemMouseEnter}
              />}
      </div>
      <div className={styles.partsHoverName} ref={hoverNameRef}>&nbsp;</div>
    </div>
  )
};

export default PartsSearch;
